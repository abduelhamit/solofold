# Routing authoring: 10 runs

Sizes are medians over correct Pages only. Tokens include cache reads.
Runs where the Author never ran `pnpm build`: 0.

## By arm (both models)

| group | n | pass@1 | 95% CI | checks | builds | raw KB | gzip KB | brotli KB | $/run | out tok | total tok | turns | min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| none | 10 | 100% | 72%–100% | 100% | 100% | 5.4 | 2.5 | 2.2 | 0.05 | 5536 | 249308 | 10.7 | 0.5 |

## By arm and model

| group | n | pass@1 | 95% CI | checks | builds | raw KB | gzip KB | brotli KB | $/run | out tok | total tok | turns | min |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| none · haiku-5-5 | 5 | 100% | 57%–100% | 100% | 100% | 5.6 | 2.5 | 2.2 | 0.01 | 8328 | 285512 | 12.0 | 0.6 |
| none · sonnet-5-5 | 5 | 100% | 57%–100% | 100% | 100% | 5.1 | 2.4 | 2.1 | 0.10 | 2743 | 213104 | 9.4 | 0.4 |

## Mechanism (from source) by arm

| arm | hash | imports solofold/route | pushState present | deps added |
|---|---|---|---|---|
| none | 10 (10 pass) | 0 | 0 | 0 |

## Failures

