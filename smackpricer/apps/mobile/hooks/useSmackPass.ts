import { useState, useEffect, useCallback } from 'react';
import { Platform } from 'react-native';
import Purchases, { type PurchasesPackage } from 'react-native-purchases';
import { fetchMyProfile, updateMyProfile } from '../lib/api';

export interface SmackPassState {
  hasSmackPass: boolean;
  maxClapBackTurns: number;
  packages: PurchasesPackage[];
  isLoading: boolean;
  purchasePackage: (pkg: PurchasesPackage) => Promise<boolean>;
  restorePurchases: () => Promise<boolean>;
}

const ENTITLEMENT_ID = 'smack_pass';

/** RevenueCat / IAP entitlement state for Smack Pass ($1.99/mo & $12.99 Lifetime). */
export function useSmackPass(userId?: string | null): SmackPassState {
  const [hasSmackPass, setHasSmackPass] = useState(false);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function initPurchases() {
      try {
        const apiKey = Platform.select({
          ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
          android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
        });

        if (apiKey) {
          Purchases.configure({ apiKey, appUserID: userId ?? undefined });
          const info = await Purchases.getCustomerInfo();
          const active = Boolean(info.entitlements.active[ENTITLEMENT_ID]);
          if (mounted) setHasSmackPass(active);

          const offerings = await Purchases.getOfferings();
          if (mounted && offerings.current?.availablePackages) {
            setPackages(offerings.current.availablePackages);
          }
        } else if (userId) {
          const profile = await fetchMyProfile();
          if (mounted) setHasSmackPass(Boolean(profile.is_smack_pass));
        }
      } catch (err) {
        console.warn('SmackPass init error:', err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    initPurchases();
    return () => {
      mounted = false;
    };
  }, [userId]);

  const syncEntitlementToDb = useCallback(
    async (active: boolean, passType: 'monthly' | 'lifetime' | null) => {
      if (!userId) return;
      await updateMyProfile({ is_smack_pass: active, smack_pass_type: passType });
    },
    [userId],
  );

  const purchasePackage = useCallback(
    async (pkg: PurchasesPackage) => {
      try {
        const { customerInfo } = await Purchases.purchasePackage(pkg);
        const active = Boolean(customerInfo.entitlements.active[ENTITLEMENT_ID]);
        setHasSmackPass(active);
        const passType = pkg.packageType === 'LIFETIME' ? 'lifetime' : 'monthly';
        await syncEntitlementToDb(active, active ? passType : null);
        return active;
      } catch {
        return false;
      }
    },
    [syncEntitlementToDb],
  );

  const restorePurchases = useCallback(async () => {
    try {
      const info = await Purchases.restorePurchases();
      const active = Boolean(info.entitlements.active[ENTITLEMENT_ID]);
      setHasSmackPass(active);
      return active;
    } catch {
      return false;
    }
  }, []);

  return {
    hasSmackPass,
    maxClapBackTurns: hasSmackPass ? 3 : 1,
    packages,
    isLoading,
    purchasePackage,
    restorePurchases,
  };
}
