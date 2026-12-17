sap.ui.define([
    "sap/ui/core/UIComponent",
    "com/itc/dealerportal/model/models",
    "sap/ui/model/json/JSONModel"
], (UIComponent, models, JSONModel) => {
    "use strict";

    return UIComponent.extend("com.itc.dealerportal.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },

        init() {
            // call the base component's init function
            UIComponent.prototype.init.apply(this, arguments);

            // set the device model
            this.setModel(models.createDeviceModel(), "device");

            // -------------------------------------------------
            // Authorization Model
            // -------------------------------------------------

            var oAuthorizationModel = new JSONModel({

                loaded: false,

                userId: null,

                roles: [],

                scopes: [],

                erpOptions: [],

                selectedErp: null,

                lastErp: null,

                needsSelection: false,

                permissions: {
                    canViewHome: false,

                    canViewPaymentOverview: false,
                    canViewPayments: false,
                    canViewInvoiceStatus: false,
                    canViewClaims: false,
                    canViewClaimsOverview: false,

                    canViewSalesOrderManagement: false,
                    canCreateOrderEnquiry: false,
                    canCreateSalesOrder: false,
                    canViewDispatch: false,
                    canViewDeliveryConfirmation: false,

                    canViewDealerFGStock: false,
                    canViewInvoiceDnCn: false,
                    canViewTestCertificate: false,
                    canViewComplaintStatus: false,

                    canViewStockLotDashboard: false,
                    canViewStockBidReport: false,

                    canViewClaimFlag: false
                }
            });

            this.setModel(
                oAuthorizationModel,
                "authorizationModel"
            );

        }
    });
});