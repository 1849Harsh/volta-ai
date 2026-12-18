# Contributing to Volta

For a bug, include a minimal reproduction with synthetic data. For a new tool,
describe its inputs, approval boundary, expected effects and recovery path
before starting implementation. Use [private reporting](SECURITY.md) for
security issues.

## Development

1. Fork the repository and create a focused branch.
2. Follow the [setup instructions](README.md#quick-start). Fetch Git LFS
   assets before working on the hologram or gestures.
3. Keep browser code in `src/components`, shared validation in `src/lib`,
   and machine-specific operations in `companion`. Do not edit generated
   Payload types or CMS routes.
4. Write a regression test for behavior changes. Use mocked responses instead
   of real prompts, screenshots or user files.

### Checks

The standalone suite runs from the repository root:

```sh
pnpm --dir companion install --ignore-workspace --frozen-lockfile
pnpm --dir companion test
```

For full-stack changes in the managed environment, run:

```sh
pnpm install --frozen-lockfile
pnpm exec tsc --noEmit --incremental false
figma make verify-deploy
```

Format only changed source files with `pnpm format <paths>`. When updating
Playwright, keep the root and standalone package versions compatible and
refresh both lockfiles. For a hardware change, report the browser, OS,
equipment and what you actually tested, including permission denial.

## Pull requests

Describe the user-visible change, tests run and limitations. Do not include
workspace exports, credentials, private URLs or production data. Identify
the source and license of any added model, artwork or library. Keep review
comments constructive and focused on the implementation.
