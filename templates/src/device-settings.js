// SPDX-License-Identifier: MIT
// Select a known model/profile for an offline first build, e.g. { model: 'X5' }.
// For a multi-model AMR, inject the available firmware configuration reader here.
// readConfiguration is an application adapter, NOT a built-in Falcon JSAPI.
export const DEVICE_SETTINGS = {
  model: '',
  // profileId: 'rk-space-one-5.4.1',
  // firmware: '5.4.1',
  // configuration: { screen: { width: 960, height: 266, direction: 270, xoffset: 0, yoffset: 107 } },
  // readConfiguration: () => myDeviceAdapter.readFalconConfig(),
};
