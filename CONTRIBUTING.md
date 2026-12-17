# Contributing

Thanks for helping improve Pinmark. This guide covers how work moves from an idea to `main`.

## Workflow

1. **Start from an issue.** Every change is tracked by an issue with context, scope and acceptance criteria. Use the issue forms; blank issues are disabled.
2. **Branch from `main`** using `<type>/<issue>-<short-description>`, for example `feat/8-camera-controls` or `fix/21-pin-offset`.
3. **Commit in small steps** using [Conventional Commits](https://www.conventionalcommits.org/):

   | Type       | Use for                                        |
   | ---------- | ---------------------------------------------- |
   | `feat`     | A user-visible feature                         |
   | `fix`      | A bug fix                                      |
   | `test`     | Adding or changing tests only                  |
   | `docs`     | Documentation only                             |
   | `ci`       | CI workflows                                   |
   | `build`    | Build system, containers, dependencies         |
   | `refactor` | Code change with no behaviour change           |
   | `chore`    | Repository maintenance that fits none of these |

   Add a scope when it helps, for example `feat(api): ...` or `fix(viewer): ...`.

4. **Open a pull request** using the template. Explain what changed, why and how it was tested, and include `Closes #<issue>`.
5. **CI must pass.** `main` is protected: changes land only through pull requests whose required checks are green and whose branch is up to date.
6. **Review your own diff** before merging, even when no approval is required.
7. **Squash-merge.** The PR title becomes the commit on `main`, so it must also follow Conventional Commits. The branch is deleted automatically.

## Local checks

Run the same checks CI runs before pushing. Commands are listed in the README under _Running the tests_.

## Architecture decisions

Significant or hard-to-reverse choices are recorded as ADRs in [`docs/decisions/`](docs/decisions/). Copy [`0000-template.md`](docs/decisions/0000-template.md), use the next number and add it to the index.

## Reporting bugs

Use the bug report form. A good report has numbered steps from a clean state, the expected and actual results, and evidence: a screenshot, a Playwright trace, or the `traceId` from the API's problem details response.

## Security and data

Never commit secrets, tokens or personal data. Configuration comes from environment variables; document new variables in `.env.example`. All sample data in this repository is synthetic.
