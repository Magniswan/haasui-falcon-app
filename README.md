# haasui-falcon-app

Reusable development guidance and templates for Falcon mini-apps running on NetEase Youdao Dictionary Pen devices.

The skill is designed for cross-model work. It requires profiling the target firmware, screen, ABI/libc, input method, and optional media/native capabilities before implementation or packaging.

## Contents

- `SKILL.md`: workflow and engineering rules for an AI coding agent.
- `references/`: detailed runtime, device profiling, native JSAPI, and media/KMS guidance.
- `templates/`: starter project, mock APIs, native SDK skeleton, build script, and profile configuration.
- `dist/haasui-falcon-app.zip`: validated distributable package.

## Install

Copy the `haasui-falcon-app` directory into the agent's skills directory, or use the zip from `dist/` with the agent's skill installer.

## Validation

The package was validated with the skill packaging tool. Device-specific values in the examples are placeholders; replace them only with evidence from the target pen profile.
