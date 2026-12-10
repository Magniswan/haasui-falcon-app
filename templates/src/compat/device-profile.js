// SPDX-License-Identifier: MIT
// Standalone pure JavaScript: no Node, business JSAPI or filesystem dependency at runtime.
import { KNOWN_PROFILES } from './known-profiles.js';

function integer(value, name, min = 0, max = 8192) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(`INVALID_PROFILE_FIELD:${name}`);
  }
  return value;
}

function rotation(value, name) {
  if (![0, 90, 180, 270].includes(value)) throw new Error(`INVALID_ROTATION:${name}`);
  return value;
}

function offset(value, name) {
  return value == null ? null : integer(value, name);
}

function layoutProfile(values) {
  const logicalWidth = integer(values.logicalWidth, 'logicalWidth', 1);
  const logicalHeight = integer(values.logicalHeight, 'logicalHeight', 1);
  const videoRotation = rotation(values.videoRotation, 'videoRotation');
  const uiRotation = rotation(values.uiRotation == null ? 0 : values.uiRotation, 'uiRotation');
  if (![0, 90, 270].includes(uiRotation)) throw new Error('UNSUPPORTED_PAGE_ROTATION');
  const rotated = videoRotation === 90 || videoRotation === 270;
  const width = rotated ? logicalHeight : logicalWidth;
  const height = rotated ? logicalWidth : logicalHeight;
  const xOffset = offset(values.xOffset, 'xOffset');
  const yOffset = offset(values.yOffset, 'yOffset');
  const swapOffsets = values.swapOffsets === true;
  return {
    logicalWidth, logicalHeight, videoRotation, uiRotation,
    viewPortWidth: integer(values.viewPortWidth == null
      ? (uiRotation ? logicalHeight : logicalWidth) : values.viewPortWidth, 'viewPortWidth', 1),
    xOffset, yOffset,
    // This is the application display area, NOT the physical panel mode.
    displayRect: xOffset == null || yOffset == null ? null : {
      x: swapOffsets ? yOffset : xOffset, y: swapOffsets ? xOffset : yOffset, width, height,
    },
  };
}

export function profileFromFalconConfig(configuration) {
  const screen = configuration && configuration.screen;
  if (!screen || typeof screen !== 'object') throw new Error('FALCON_SCREEN_REQUIRED');
  const width = integer(screen.width, 'screen.width', 1, 4096);
  const height = integer(screen.height, 'screen.height', 1, 4096);
  const direction = rotation(screen.direction, 'screen.direction');
  const landscapePage = width < height && (direction === 0 || direction === 180);
  let videoRotation = direction;
  if (landscapePage) {
    videoRotation = (direction + 270) % 360;
    if (screen.video_direction != null) {
      const hint = rotation(screen.video_direction, 'screen.video_direction');
      if (hint === 90 || hint === 270) videoRotation = hint;
    }
  }
  return layoutProfile({
    logicalWidth: Math.max(width, height), logicalHeight: Math.min(width, height),
    videoRotation, uiRotation: landscapePage ? (videoRotation - direction + 360) % 360 : 0,
    viewPortWidth: landscapePage ? width : Math.max(width, height),
    xOffset: screen.xoffset, yOffset: screen.yoffset,
    swapOffsets: !landscapePage && (videoRotation === 90 || videoRotation === 270),
  });
}

const identity = value => String(value || '').trim().toLowerCase();

export function knownProfileCandidates({ model, platform } = {}) {
  return KNOWN_PROFILES.filter(item => (!platform || item.platform === platform)
    && (!model || [item.model, ...item.aliases].some(name => identity(name) === identity(model))))
    .map(item => JSON.parse(JSON.stringify(item)));
}

// Prefer live config, then an explicitly chosen or uniquely named historical profile.
// A model/firmware hint never activates a decoder, display hook or driver.
export function resolveCompatibility({ profileId, model, firmware, platform,
  configuration, readConfiguration } = {}) {
  const warnings = [];
  let known = null;
  if (profileId) {
    known = KNOWN_PROFILES.find(item => item.id === profileId);
    if (!known) throw new Error('UNKNOWN_PROFILE_ID');
    if (platform && known.platform !== platform) throw new Error('PROFILE_PLATFORM_MISMATCH');
    if (model && ![known.model, ...known.aliases].some(name => identity(name) === identity(model))) {
      throw new Error('PROFILE_MODEL_MISMATCH');
    }
  } else if (model) {
    const candidates = knownProfileCandidates({ model, platform });
    const exact = firmware ? candidates.filter(item => item.firmware === firmware) : [];
    if (exact.length === 1) known = exact[0];
    else if (candidates.length === 1) known = candidates[0];
    else if (candidates.length > 1) warnings.push('AMBIGUOUS_PRESET');
  }
  if (known && (!firmware || !known.firmware)) warnings.push('FIRMWARE_NOT_CONFIRMED');
  else if (known && known.firmware !== firmware) warnings.push('FIRMWARE_DIFFERS_FROM_PRESET');
  let config = configuration;
  if (config == null && typeof readConfiguration === 'function') {
    try { config = readConfiguration(); } catch (_) { warnings.push('RUNTIME_CONFIG_UNAVAILABLE'); }
    if (config && typeof config.then === 'function') throw new Error('SYNC_CONFIG_READER_REQUIRED');
  }
  let profile;
  let source;
  if (config != null) {
    // Invalid data is not the same as missing data: report it, don't hide it with a preset.
    profile = profileFromFalconConfig(config);
    source = 'runtime';
  } else if (known) {
    profile = known.screen ? profileFromFalconConfig({ screen: known.screen }) : layoutProfile(known.layout);
    source = 'preset';
  } else {
    throw new Error('SCREEN_CONFIG_OR_KNOWN_PROFILE_REQUIRED');
  }
  if (!profile.displayRect) warnings.push('DISPLAY_OFFSETS_UNKNOWN');
  return { profile, source, warnings, known: known ? JSON.parse(JSON.stringify(known)) : null };
}

export function pageStyles(profile) {
  const { logicalWidth: width, logicalHeight: height, uiRotation } = profile;
  const root = { width: `${uiRotation ? height : width}px`, height: `${uiRotation ? width : height}px` };
  const content = { width: `${width}px`, height: `${height}px` };
  if (uiRotation) Object.assign(content, {
    position: 'absolute', transformOrigin: '0px 0px',
    left: uiRotation === 90 ? `${height}px` : '0px',
    top: uiRotation === 270 ? `${width}px` : '0px',
    transform: `rotate(${uiRotation === 270 ? -90 : 90}deg)`,
  });
  return { root, content };
}

// pageX/pageY are already transformed by Falcon; transform screen fields only, once.
export function logicalScreenEvent(event, profile) {
  if (!event || !profile.uiRotation || event.__falconLogicalScreen) return event;
  const copyPoint = point => {
    if (!point || typeof point.screenX !== 'number' || typeof point.screenY !== 'number'
        || !Number.isFinite(point.screenX) || !Number.isFinite(point.screenY)) return point;
    return profile.uiRotation === 270
      ? { ...point, screenX: profile.logicalWidth - point.screenY, screenY: point.screenX }
      : { ...point, screenX: point.screenY, screenY: profile.logicalHeight - point.screenX };
  };
  const result = { ...copyPoint(event), __falconLogicalScreen: true };
  for (const key of ['touches', 'changedTouches']) {
    if (event[key]) result[key] = Array.from(event[key], copyPoint);
  }
  return result;
}

function rotateUnit(x, y, angle) {
  if (angle === 90) return { x: 1 - y, y: x };
  if (angle === 180) return { x: 1 - x, y: 1 - y };
  if (angle === 270) return { x: y, y: 1 - x };
  return { x, y };
}

function mapRect(rect, profile, destination, angle, rounding) {
  const { x, y, width, height } = rect;
  if (![x, y, width, height].every(Number.isFinite) || x < 0 || y < 0 || width <= 0 || height <= 0
      || x + width > profile.logicalWidth || y + height > profile.logicalHeight) {
    throw new Error('LOGICAL_RECT_OUT_OF_BOUNDS');
  }
  if (!['nearest', 'outward'].includes(rounding)) throw new Error('INVALID_RECT_ROUNDING');
  const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]
    .map(([px, py]) => rotateUnit(px / profile.logicalWidth, py / profile.logicalHeight, angle));
  const low = rounding === 'outward' ? Math.floor : Math.round;
  const high = rounding === 'outward' ? Math.ceil : Math.round;
  const left = low(destination.x + Math.min(...corners.map(p => p.x)) * destination.width);
  const top = low(destination.y + Math.min(...corners.map(p => p.y)) * destination.height);
  const right = high(destination.x + Math.max(...corners.map(p => p.x)) * destination.width);
  const bottom = high(destination.y + Math.max(...corners.map(p => p.y)) * destination.height);
  if (right <= left || bottom <= top) throw new Error('EMPTY_MAPPED_RECT');
  return { x: left, y: top, width: right - left, height: bottom - top };
}

export function logicalRectToDisplay(rect, profile, rounding = 'nearest') {
  if (!profile.displayRect) throw new Error('DISPLAY_OFFSETS_REQUIRED');
  return mapRect(rect, profile, profile.displayRect, profile.videoRotation, rounding);
}

export function logicalRectToSurface(rect, profile, rounding = 'nearest') {
  return mapRect(rect, profile, { x: 0, y: 0,
    width: profile.uiRotation ? profile.logicalHeight : profile.logicalWidth,
    height: profile.uiRotation ? profile.logicalWidth : profile.logicalHeight }, profile.uiRotation, rounding);
}
