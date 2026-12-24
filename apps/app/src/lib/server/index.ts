import initAnalysisController from "#/lib/server/analysis";
import initAssetController from "#/lib/server/asset";
import initAuthController from "#/lib/server/auth";
import initChatbotController from "#/lib/server/chatbot";
import initCommunityController from "#/lib/server/community";
import initConversationController from "#/lib/server/conversation";
import initDesignController from "#/lib/server/design";
import initGenerateController from "#/lib/server/generate";
import initImprintController from "#/lib/server/imprint";
import initInventoryController from "#/lib/server/inventory";
import initNotificationController from "#/lib/server/notification";
import initOrderController from "#/lib/server/order";
import initPaymentController from "#/lib/server/payment";
import initPrintAreaController from "#/lib/server/print-area";
import initProductController from "#/lib/server/product";
import initRefundController from "#/lib/server/refund";
import initUserController from "#/lib/server/user";
import initVariantController from "#/lib/server/variant";
import type { ServerFetch } from "#/lib/types";

export default function generateServerFunctions(fetch: ServerFetch) {
  return {
    analysis: initAnalysisController(fetch),
    asset: initAssetController(fetch),
    auth: initAuthController(fetch),
    chatbot: initChatbotController(fetch),
    community: initCommunityController(fetch),
    conversation: initConversationController(fetch),
    design: initDesignController(fetch),
    generate: initGenerateController(fetch),
    imprint: initImprintController(fetch),
    inventory: initInventoryController(fetch),
    notification: initNotificationController(fetch),
    order: initOrderController(fetch),
    payment: initPaymentController(fetch),
    printArea: initPrintAreaController(fetch),
    product: initProductController(fetch),
    refund: initRefundController(fetch),
    user: initUserController(fetch),
    variant: initVariantController(fetch),
  };
}
