#!/usr/bin/env bash
#
# Build and publish @novant/sdk to npm.
#
# Uses your `npm login` session; npm prompts for 2FA in the browser.
# Version is read from package.json (the single source of truth).
#
# Release steps (working tree must be clean and pushed to origin/main):
#
#   npm login                                 # once per session
#   ./publish.sh                              # test, build, publish, tag vX.Y.0, push tag
#
# Then roll to the next cycle:
#
#   npm version X.Y.0 --no-git-tag-version    # i.e. 0.6.0 after publishing 0.5.0
#
#   In changelog.md, date the released heading, i.e.
#   "## Version 0.5 (20-Dec-2026)", and add "## Version 0.6 (working)"
#   above it. Commit as "Roll to X.Y cycle" and push.
#

set -euo pipefail

cd "$(dirname "$0")"

version=$(node -p "require('./package.json').version")

if [[ -n "$(git status --porcelain)" ]]; then
  echo "error: working tree not clean" >&2
  exit 1
fi

if git rev-parse -q --verify "refs/tags/v$version" >/dev/null; then
  echo "error: tag v$version already exists; roll the version in package.json" >&2
  exit 1
fi

if ! user=$(npm whoami 2>/dev/null); then
  echo "error: not logged in to npm; run 'npm login' first" >&2
  exit 1
fi

echo "Publishing @novant/sdk $version to npm as $user"
read -r -p "Continue? [y/N] " confirm
if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
  echo "aborted"
  exit 1
fi

npm ci
npm run typecheck
npm run test:unit
npm run build

npm publish

git tag "v$version"
git push --tags

echo "published @novant/sdk $version"

# print (do not run) the steps to roll to the next cycle
IFS=. read -r major minor _ <<< "$version"
cur="$major.$minor"
next="$major.$((minor + 1))"
cat <<EOF

Next, roll to the $next cycle:

  npm version $next.0 --no-git-tag-version

  In changelog.md, date the released heading and add the next one:

    ## Version $next (working)

    ## Version $cur ($(date +%-d-%b-%Y))

  git commit -am "Roll to $next cycle" && git push
EOF
