# Google AdSense for ASCENT

## Current implementation

ASCENT uses one controlled Google AdSense Display unit for the selected publisher account.

- `ads.txt` is present at the site root with the publisher’s authorised-seller entry.
- The document head includes the publisher’s public `google-adsense-account` meta tag for site identification without loading ads during gameplay.
- The manual responsive Display unit uses the public slot configured in `index.html`.
- The AdSense script is **not** loaded on initial page load. ASCENT requests it only after a player finishes a normal solo flight and the Flight Complete screen is visible.
- The ad is placed near the top of that content-rich Flight Complete screen, after the result heading and summary and before the score/actions.
- No ad is requested during prompts, timers, the pause dialog, checkpoints, lobby, Online Versus Sprint, loading, navigation, or a standalone “continue” screen.
- **Automatic Ads must remain disabled** in the AdSense dashboard. Auto Ads can inject uncontrolled placements and defeat this fixed placement.

## Why this placement

Google reported: **Google-served ads on screens without publisher content**. ASCENT therefore does not use a separate ad/continue modal or an interstitial. The manual ad lives only inside the existing Flight Complete page, which contains the completed result, score, personal best, and game content.

## AdSense checklist

1. Confirm that `https://playascent.online` is live over HTTPS.
2. In AdSense, go to **Advertenties → Op site → playascent.online** and turn **Automatische advertenties** off.
3. In **Sites**, ensure `playascent.online` is ready/approved before expecting a live ad.
4. In **Privacy en berichten**, create and publish the required European regulations consent message using Google’s CMP or another Google-certified CMP before enabling personalised ads for EEA, UK, or Swiss visitors.
5. If AdSense reports a policy issue, resolve it in the dashboard and request review only after the updated live site has been checked.

## Do not do these things

- Do not enable Auto Ads: they can place ads elsewhere in the game.
- Do not put Google-served ads on a standalone interstitial, loading, navigation, alert, or “continue” screen.
- Do not use somebody else’s publisher ID or ad unit.
- Do not click your own ads or ask others to click them.
- Do not label an ad as game content or place it directly against a game-control button.
- Do not enable personalised ads for European visitors before the consent message is live.
