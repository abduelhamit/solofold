# Routing authoring: 30 runs

Sizes are medians over correct Pages only. Tokens include cache reads.
Runs where the Author never ran `pnpm build`: 0.

## By arm (both models)

| group | n | pass@1 | 95% CI | checks | builds | raw KB | gzip KB | brotli KB | $/run | out tok | total tok | turns | min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| helper | 10 | 100% | 72%–100% | 100% | 100% | 5.3 | 2.4 | 2.1 | 0.06 | 4175 | 268171 | 10.5 | 0.4 |
| none | 10 | 100% | 72%–100% | 100% | 100% | 5.4 | 2.5 | 2.2 | 0.07 | 5953 | 271918 | 11.4 | 0.5 |
| pattern | 10 | 100% | 72%–100% | 100% | 100% | 5.2 | 2.4 | 2.1 | 0.06 | 5309 | 281574 | 11.1 | 0.5 |

## By arm and model

| group | n | pass@1 | 95% CI | checks | builds | raw KB | gzip KB | brotli KB | $/run | out tok | total tok | turns | min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| helper · haiku-5-5 | 5 | 100% | 57%–100% | 100% | 100% | 5.5 | 2.5 | 2.2 | 0.01 | 5673 | 293536 | 10.2 | 0.4 |
| helper · sonnet-5-5 | 5 | 100% | 57%–100% | 100% | 100% | 5.1 | 2.4 | 2.1 | 0.11 | 2677 | 242806 | 10.8 | 0.4 |
| none · haiku-5-5 | 5 | 100% | 57%–100% | 100% | 100% | 6.1 | 2.7 | 2.4 | 0.01 | 9329 | 299654 | 13.0 | 0.7 |
| none · sonnet-5-5 | 5 | 100% | 57%–100% | 100% | 100% | 5.0 | 2.4 | 2.0 | 0.13 | 2578 | 244182 | 9.8 | 0.4 |
| pattern · haiku-5-5 | 5 | 100% | 57%–100% | 100% | 100% | 5.3 | 2.5 | 2.2 | 0.01 | 7924 | 320230 | 11.8 | 0.6 |
| pattern · sonnet-5-5 | 5 | 100% | 57%–100% | 100% | 100% | 5.1 | 2.4 | 2.1 | 0.11 | 2694 | 242919 | 10.4 | 0.4 |

## Mechanism (from source) by arm

| arm | hash | hash+pushState | imports solofold/route | pushState present | deps added |
|---|---|---|---|---|---|
| helper | 10 (10 pass) | 0 | 10 | 0 | 0 |
| none | 9 (9 pass) | 1 (1 pass) | 0 | 1 | 0 |
| pattern | 10 (10 pass) | 0 | 0 | 0 | 0 |

## Failures

