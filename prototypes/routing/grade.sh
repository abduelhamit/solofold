#!/bin/zsh
# usage: grade.sh <workdir> <task>   (task variants like recipes-nocue use recipes.spec.ts)   -> builds the Page and runs the hidden checks, JSON report on stdout
set -u
here=${0:A:h}
(cd $1 && pnpm build >build.log 2>&1) || { echo '{"build":false}'; exit 0; }
PAGE_FILE=$1/dist/index.html npx --prefix $here playwright test -c $here/playwright.config.ts $here/grader/${2%%-*}.spec.ts --reporter=json 2>/dev/null
