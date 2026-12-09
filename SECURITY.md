# Security Policy

## Supported versions

Security fixes go into the latest release of wgblas on npm. Please update to
it before reporting.

## Reporting a vulnerability

Please don't open a public issue for a security problem. Report it privately
through GitHub instead:
[Security → Report a vulnerability](https://github.com/manit2004/wgblas/security/advisories/new).

Include the wgblas version, the browser or Node.js version, the GPU, and the
smallest code that shows the problem.

You'll get a reply within 7 days. Once a fix is released, the advisory is
published, crediting you unless you'd rather not be named.

## Scope

In scope: wgblas's own code, for example input validation that lets a call
read or write outside the buffers it was given, or anything that crashes or
hangs the host page beyond the call that caused it.

Bugs in a browser's or runtime's WebGPU implementation (Dawn, wgpu, WebKit)
belong with that project; we're happy to help pass them on.
