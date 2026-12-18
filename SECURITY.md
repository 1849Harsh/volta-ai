# Security policy

## Reporting a security issue

Do not post sensitive details in a public issue, discussion or pull request.
If **Security → Report a vulnerability** is available, use GitHub's private
reporting form. Otherwise contact the repository owner privately to arrange
a secure channel before sharing details. Include the affected revision,
platform, expected behavior and impact using synthetic data only.

## Operating safely

- Run the companion as a normal user on a trusted computer. Keep both it and
  Ollama on loopback. Origin checks do not authenticate other local processes.
- Allow only your own app origin. Reject unexpected desktop approval prompts.
  Shut down the companion when not in use.
- Treat model output, imported projects, documents and web pages as untrusted.
  Review recommendations before acting on them.
- Workspace exports are plaintext. Keep them out of version control, together
  with secrets, terminal transcripts, screenshots and browser profiles.
- Do not use monitor data as an authorization signal. Its per-tab channel is
  for ephemeral measurements, not user authentication.

Changes to desktop permissions, origin handling, telemetry fields and model
context need explicit review and tests that exercise rejection paths.
