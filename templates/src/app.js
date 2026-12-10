import { BasePage } from './base-page.js';
import { DEVICE_SETTINGS } from './device-settings.js';
import { resolveCompatibility } from './compat/device-profile.js';

class App extends $falcon.App {
  constructor() {
    super();
  }

  onLaunch(options) {
    super.onLaunch(options);
    const compatibility = resolveCompatibility(DEVICE_SETTINGS);
    globalThis.$deviceProfile = compatibility.profile;
    this.setViewPort(compatibility.profile.viewPortWidth);
    if (compatibility.warnings.length) console.log('[compat] ' + compatibility.warnings.join(','));
    $falcon.useDefaultBasePageClass(BasePage);
  }

  onShow() {
    super.onShow();
  }

  onHide() {
    super.onHide();
  }

  onDestroy() {
    super.onDestroy();
  }
}

export default App;
