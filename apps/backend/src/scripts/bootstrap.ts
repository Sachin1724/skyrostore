import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  createApiKeysWorkflow,
  createRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";

/**
 * One-time setup of an empty database, after `medusa db:migrate`: the store (INR), its sales channel,
 * an India region, and the publishable key the storefront sends. Safe to run twice; it only fills gaps.
 * Creates no products, prices or demo data. Shipping options and tax rates are business decisions, set in the admin.
 *
 *   npx medusa exec ./src/scripts/bootstrap.ts
 */
export default async function bootstrap({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER) as any;
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as any;
  const storeModule = container.resolve(Modules.STORE) as any;
  const channels = container.resolve(Modules.SALES_CHANNEL) as any;

  let [store] = await storeModule.listStores();
  if (!store) {
    store = await storeModule.createStores({
      name: "Skyrostore",
      supported_currencies: [{ currency_code: "inr", is_default: true }],
    });
    logger.info("Created store.");
  }

  let channelId: string | undefined = store.default_sales_channel_id;
  if (!channelId) {
    const [existing] = await channels.listSalesChannels({ name: "Default Sales Channel" });
    channelId = existing?.id ?? (await channels.createSalesChannels({ name: "Default Sales Channel" })).id;
    await updateStoresWorkflow(container).run({
      input: { selector: { id: store.id }, update: { default_sales_channel_id: channelId } },
    });
    logger.info("Set default sales channel.");
  }

  const { data: regions } = await query.graph({ entity: "region", fields: ["id", "currency_code"] });
  if (!regions.length) {
    const { data: providers } = await query.graph({ entity: "payment_provider", fields: ["id"] });
    const razorpay = providers.some((p: any) => p.id === "pp_razorpay");
    if (!razorpay) logger.warn("pp_razorpay is not registered (RAZORPAY_KEY_ID unset?): region created without a payment provider.");
    await createRegionsWorkflow(container).run({
      input: {
        regions: [
          { name: "India", currency_code: "inr", countries: ["in"], ...(razorpay ? { payment_providers: ["pp_razorpay"] } : {}) },
        ],
      },
    });
    logger.info("Created India region.");
  }

  const { data: keys } = await query.graph({
    entity: "api_key",
    fields: ["id", "token", "type", "revoked_at"],
    filters: { type: "publishable" },
  });
  let key = keys.find((k: any) => !k.revoked_at);
  if (!key) {
    const { result } = await createApiKeysWorkflow(container).run({
      input: { api_keys: [{ title: "Storefront", type: "publishable", created_by: "bootstrap" }] },
    });
    key = result[0];
    await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: key.id, add: [channelId!] } });
    logger.info("Created publishable key.");
  }
  logger.info(`PUBLISHABLE KEY (NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY): ${key.token}`);
}
