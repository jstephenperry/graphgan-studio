# Repository Guidelines

## Project Structure

GraphGAN Studio starts with an empty workspace. When adding the first component, use the directory layout expected by its tooling and record the entry points in the root `README.md`. A simple layout could use `src/` for application code, `tests/` for automated tests, and `assets/` for checked-in static files.

## Build and Development

The project has no build, test, or local run commands yet. When introducing tooling, document prerequisites, dependency installation, and the exact commands to run from the repository root. Explain which command starts the project locally and, if applicable, which one produces a build.

## Coding Style and Naming

Follow the conventions of the language and framework you introduce. Once formatter and linter settings exist, use them for indentation and formatting and document how to run both checks. Use descriptive file and module names that follow the surrounding code.

## Testing and Verification

The project has no test framework or coverage target yet. When adding tests, follow the framework’s discovery conventions and document how to run the full suite and an individual test. For a bug fix, cover the failing behavior when practical. Run the relevant checks against the final changes and report the results.

## Commits and Pull Requests

There is no Git history to establish a commit convention. For the first commits, consider short, action-oriented subjects such as `Add project setup`. In pull requests, explain the change and how you verified it. Link related issues when available and include screenshots for visible interface changes.
