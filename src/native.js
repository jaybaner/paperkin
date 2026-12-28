// Bridge to iPhone features. Bundled into docs/app/native.js by `npm run build`.
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';

const FILE = 'paperkin.json';
export const PRODUCTS = ['com.jaybanerjee.paperkin.plus.yearly', 'com.jaybanerjee.paperkin.plus.monthly'];
const opts = { path: FILE, directory: Directory.Library, encoding: Encoding.UTF8 };
const isPlus = list => list.some(p => PRODUCTS.includes(p.productIdentifier) && p.isActive !== false && !p.revocationDate);

window.Native = {
  isApp: Capacitor.isNativePlatform(),
  async load() { try { return (await Filesystem.readFile(opts)).data; } catch { return null; } },
  save: data => Filesystem.writeFile({ ...opts, data }),
  async share(name, text) {
    const f = await Filesystem.writeFile({ path: name, directory: Directory.Cache, encoding: Encoding.UTF8, data: text });
    await Share.share({ title: name, files: [f.uri] });
  },
  async askReminders() { return (await LocalNotifications.requestPermissions()).display === 'granted'; },
  async setReminders(list) {
    const old = (await LocalNotifications.getPending()).notifications;
    if (old.length) await LocalNotifications.cancel({ notifications: old.map(n => ({ id: n.id })) });
    if (list.length) await LocalNotifications.schedule({ notifications: list.map((n, i) => ({ id: i + 1, title: n.title, body: n.body, schedule: { at: n.at } })) });
  },
  async products() {
    const { products } = await NativePurchases.getProducts({ productIdentifiers: PRODUCTS, productType: PURCHASE_TYPE.SUBS });
    return products.map(p => ({ id: p.identifier, price: p.priceString, trial: p.introductoryPrice && p.introductoryPrice.price === 0 && p.introEligibility !== 1 /* already used */ ? p.introductoryPrice.subscriptionPeriod : null }));
  },
  async plus() { return isPlus((await NativePurchases.getPurchases({ onlyCurrentEntitlements: true })).purchases); },
  async buy(id) { await NativePurchases.purchaseProduct({ productIdentifier: id, productType: PURCHASE_TYPE.SUBS }); return this.plus(); },
  async restore() { await NativePurchases.restorePurchases(); return this.plus(); },
  manage: () => NativePurchases.manageSubscriptions(),
  onChange: fn => NativePurchases.addListener('transactionUpdated', fn)
};
