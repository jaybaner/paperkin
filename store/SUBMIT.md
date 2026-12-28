# Steps to submit

1. **Join the Apple Developer Program** at developer.apple.com/programs with your own Apple Account ($99 a year, two-factor sign-in, ID check).
2. In **App Store Connect > Business**, accept the Paid Apps agreement and add your bank and tax details. Subscriptions cannot be sold or tested until this is active.
3. Apply for the **App Store Small Business Program** (15% commission instead of 30%).
4. In the developer site, register the bundle ID `com.jaybanerjee.paperkin` with In-App Purchase.
5. In App Store Connect, create the app and paste the text from `LISTING.md`. Add the five images in `screenshots/`.
6. Create the two subscriptions exactly as listed. Each needs a review screenshot of the Plus screen.
7. In **Users and Access > Integrations**, create an App Store Connect API key with the Admin role. Download the .p8 file.
8. In this repository, open **Settings > Secrets and variables > Actions** and add:
   - `ASC_KEY_ID`: the key's ID
   - `ASC_ISSUER_ID`: the issuer ID shown above the keys
   - `ASC_KEY_P8`: the full text of the .p8 file
   - `APPLE_TEAM_ID`: from developer.apple.com, under Membership
9. Run **Actions > Send to TestFlight**. No Mac is needed.
10. Install it from TestFlight. Test a purchase, a restore, a cancelled plan, a reminder and a backup on a real iPhone.
11. Give it to 10 to 20 families through TestFlight. Fix what they trip over.
12. Attach the build and both subscriptions to version 1.0, then press **Submit for Review**.

If you sell in the EU, App Store Connect will also ask for your trader status. Traders' contact details are shown on the EU listing.
