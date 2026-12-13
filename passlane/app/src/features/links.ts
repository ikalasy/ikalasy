/**
 * Links that leave the app, and the copy around the Support ID. Opening a link never throws into
 * a screen: with no browser (or any other failure) the caller gets false and shows the address.
 */
import { Linking } from 'react-native';

/** The published privacy policy (passlane/web). Settings and the paywall both link to it. */
export const PRIVACY_POLICY_URL = 'https://getpasslane.app/privacy';

/** Opens `url` outside the app; resolves false instead of throwing when nothing can open it. */
export async function openExternalLink(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/** Shown when the privacy policy could not be opened. */
export const PRIVACY_LINK_FALLBACK = `No browser was found. The privacy policy is at ${PRIVACY_POLICY_URL}`;

/** Shown in Settings under the Support ID. */
export const SUPPORT_ID_HELP = 'Quote this ID when you ask about a purchase or request deletion of your data.';

/** Shown instead of a Support ID when the billing service has none (builds without RevenueCat). */
export const SUPPORT_ID_UNAVAILABLE = 'Not available in this build';
