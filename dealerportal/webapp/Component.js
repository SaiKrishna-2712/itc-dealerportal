sap.ui.define([
    "sap/ui/core/UIComponent",
    "com/itc/dealerportal/model/models",
    "sap/ui/model/json/JSONModel",
    "sap/m/Dialog",
    "sap/m/Button",
    "sap/m/Text"
], (UIComponent, models, JSONModel, Dialog, Button, Text) => {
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
            // Session Timeout Watcher
            // -------------------------------------------------

            this._initSessionTimeoutWatcher();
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
            sessionStorage.removeItem(
                "itcDealerPortal.selectedErp"
            );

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

            UIComponent.prototype.destroy.apply(this, arguments);
        }
    });
});