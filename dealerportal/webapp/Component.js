sap.ui.define([
    "sap/ui/core/UIComponent",
    "com/itc/dealerportal/model/models",
    "sap/ui/model/json/JSONModel",
    "sap/m/Dialog",
    "sap/m/Button",
    "sap/m/Text",
    "sap/ui/model/odata/v2/ODataModel"
], (UIComponent, models, JSONModel, Dialog, Button, Text, ODataModel) => {
    "use strict";

    // -------------------------------------------------
    // Session Timeout Configuration
    // -------------------------------------------------

    const INACTIVITY_TIMEOUT_MS = 18 * 60 * 1000;

    const ACTIVITY_EVENTS = [
        "mousemove",
        "keydown",
        "mousedown",
        "touchstart",
        "scroll",
        "click"
    ];

    // -------------------------------------------------
    // ERP header (x-erp) Configuration
    // -------------------------------------------------

    const ERP_STORAGE_KEY = "itcDealerPortal.selectedErp";

    // Add any other OData model used by the Stock Lot pages
    const ERP_HEADER_MODELS = [
        "stockLotOdataModel",
        "customerOdataModel"
    ];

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

            // -------------------------------------------------
            // x-erp header
            // -------------------------------------------------

            this._initErpHeader(oAuthorizationModel);

            // -------------------------------------------------
            // Session Timeout Watcher
            // -------------------------------------------------

            this._initSessionTimeoutWatcher();
        },

        // ============================================================
        // ERP HEADER
        // ============================================================

        _initErpHeader(oAuthModel) {

            this._mServiceModels = {};

            const fnApplyErp = () => {

                const sErp = oAuthModel.getProperty("/selectedErp");

                if (!sErp) {

                    // Lost on reload: restore it. This fires the change again.
                    const sSaved = sessionStorage.getItem(ERP_STORAGE_KEY);

                    if (sSaved) {
                        oAuthModel.setProperty("/selectedErp", sSaved);
                    }

                    return;
                }

                ERP_HEADER_MODELS
                    .map((sName) => this.getModel(sName))
                    .concat(Object.values(this._mServiceModels))
                    .forEach((oModel) => {
                        if (oModel) {
                            oModel.setHeaders(
                                Object.assign({}, oModel.getHeaders(), { "x-erp": sErp })
                            );
                        }
                    });
            };

            oAuthModel.bindProperty("/selectedErp").attachChange(fnApplyErp);

            fnApplyErp();
        },

        // For requests that don't go through an OData model (jQuery.ajax)
        getErpHeaders() {
            const sErp = this.getModel("authorizationModel").getProperty("/selectedErp") ||
                sessionStorage.getItem(ERP_STORAGE_KEY);

            return sErp ? { "x-erp": sErp } : {};
        },

        // Extra V2 services that sit beside stock-lot
        getServiceModel(sService) {
            if (!this._mServiceModels[sService]) {
                const sUrl = this.getModel("stockLotOdataModel").sServiceUrl
                    .replace(/\/odata\/v[24]\/.*$/, `/odata/v2/${sService}/`);

                this._mServiceModels[sService] = new ODataModel(sUrl, {
                    headers: this.getErpHeaders()
                });
            }

            return this._mServiceModels[sService];
        },

        // ============================================================
        // SESSION TIMEOUT
        // ============================================================

        _initSessionTimeoutWatcher() {

            this._bSessionDialogOpen = false;

            this._fnActivityHandler =
                this._onUserActivity.bind(this);

            ACTIVITY_EVENTS.forEach((sEvent) => {

                document.addEventListener(
                    sEvent,
                    this._fnActivityHandler,
                    {
                        passive: true
                    }
                );

            });

            this._resetInactivityTimer();
        },

        _clearSessionTimeoutWatcher() {

            if (this._iInactivityTimer) {

                clearTimeout(this._iInactivityTimer);

                this._iInactivityTimer = null;
            }

            if (this._fnActivityHandler) {

                ACTIVITY_EVENTS.forEach((sEvent) => {

                    document.removeEventListener(
                        sEvent,
                        this._fnActivityHandler
                    );

                });

                this._fnActivityHandler = null;
            }
        },

        _onUserActivity() {

            if (this._bSessionDialogOpen) {
                return;
            }

            this._resetInactivityTimer();
        },

        _resetInactivityTimer() {

            if (this._iInactivityTimer) {

                clearTimeout(this._iInactivityTimer);
            }

            this._iInactivityTimer = setTimeout(
                this._onInactivityTimeout.bind(this),
                INACTIVITY_TIMEOUT_MS
            );
        },

        _onInactivityTimeout() {

            if (this._bSessionDialogOpen) {
                return;
            }

            this._bSessionDialogOpen = true;

            // Stop listening for user activity
            this._clearSessionTimeoutWatcher();

            // Clear selected ERP from sessionStorage
            sessionStorage.removeItem(ERP_STORAGE_KEY);

            // -------------------------------------------------
            // Session Timeout Dialog
            // -------------------------------------------------

            const oDialog = new Dialog({

                title: "Session Timeout",

                titleAlignment: "Center",

                state: "Warning",

                icon: "sap-icon://warning",

                type: "Message",

                content: [
                    new Text({
                        text: "Your session has expired due to inactivity. Please reload the page to continue.",
                        wrapping: true
                    })
                ],

                escapeHandler: (oPromise) => {
                    oPromise.reject();
                },

                beginButton: new Button({

                    text: "Reload Page",

                    type: "Emphasized",

                    press: () => {

                        window.location.reload();
                    }
                })
            });

            oDialog.setInitialFocus(
                oDialog.getBeginButton()
            );

            oDialog.open();
        },

        // ============================================================
        // COMPONENT DESTROY
        // ============================================================

        destroy() {

            this._clearSessionTimeoutWatcher();

            Object.values(this._mServiceModels || {}).forEach((oModel) => oModel.destroy());

            UIComponent.prototype.destroy.apply(this, arguments);
        }
    });
});