# 0001: Start with an installable web app, not a native iOS app

- Status: accepted
- Date: 2026-12-22

## Context

The app is a personal project for one user on an iPhone. The original plan suggested SwiftUI. A native app needs a Mac with Xcode, and an Apple developer account to keep it on the phone for more than a week.

## Decision

Build a React + TypeScript progressive web app (PWA), hosted as a static site and added to the iPhone home screen.

## Consequences

- Ships to the phone in minutes, from any computer, with no App Store review.
- Works on other phones and a laptop for free.
- Gives up native-only features for now, mainly iOS subject lifting and home screen widgets.
- A native client can come later on the same backend, since the rules live in the database.
