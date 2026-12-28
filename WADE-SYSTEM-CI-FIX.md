# Wade System CI repair

## Fixed failure
`WQScanInodeCheckpointTests` relies on two concurrent scan workers to simulate
an interrupted first range while another range completes. On CI hosts with a
small reported processor count, the production worker-count formula could
select one worker. The fixture then blocked its only worker and never reached
the progress callback that simulates process termination, causing the
900-second timeout.

## Change
Under `WQ_ACCESS_TESTING` only, `wq_scan_children` now uses two workers.
Normal application builds retain the original adaptive worker policy.

## Additional validation
- Localization lookup keys were aligned with the existing translated keys;
  the visible product name remains Wade System via the localized values and
  Info.plist branding.
- Shell scripts pass `bash -n`.
- Info.plist and entitlements.plist parse successfully.
- Localization, release-policy, update-source and browser UI regression tests
  pass in the available environment.

The complete Apple toolchain build and Objective-C checkpoint test must still
run on the macOS GitHub Actions runner; this environment does not include
Xcode, the iOS/macOS SDKs, or Apple's build tools.
