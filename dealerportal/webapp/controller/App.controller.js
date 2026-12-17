
sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "com/itc/dealerportal/utils/service/AuthorizationService"
], (BaseController, Device, MessageToast, AuthorizationService) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.App", {

        _bRouterInitialized: false,

        onInit() {
            var mAppViewModel = this.getOwnerComponent().getModel("mAppViewModel");
            mAppViewModel.setProperty("/isMenuExpanded", false);
            this.getCurrentUserDetails(this);
            this.getUserRoleDetails();
        },

        // =====================================================
        // Get User Authorization Details
        // =====================================================

        getUserRoleDetails: function () {

            var that = this;

            var oAuthorizationModel =
                this.getOwnerComponent()
                    .getModel("authorizationModel");

            console.log(
                "Getting user authorization details..."
            );

            var sUrl =
                "pspd_routing/portal/getUserContext";

            this.doAjax(
                sUrl,
                "GET",
                null,

                function (oData) {

                    console.log(
                        "User Context API Response:",
                        oData
                    );

                    var aRoles =
                        oData.roles || [];

                    var aScopes =
                        oData.scopes || [];

                    /*
                     * Store complete user context
                     */
                    oAuthorizationModel.setData({
                        ...oData,

                        loaded: true,

                        authorized: false,

                        permissions: {}
                    });

                    /*
                     * Validate role
                     */
                    if (aRoles.length === 0) {

                        console.warn(
                            "User does not have any role assigned."
                        );

                        that._handleUnauthorizedUser();

                        return;
                    }

                    /*
                     * Validate scopes
                     */
                    if (aScopes.length === 0) {

                        console.warn(
                            "User does not have any authorization scopes."
                        );

                        that._handleUnauthorizedUser();

                        return;
                    }

                    /*
                     * Initialize authorization service
                     */
                    AuthorizationService.initialize(
                        oData
                    );

                    /*
                     * User is authorized
                     */
                    oAuthorizationModel.setProperty(
                        "/authorized",
                        true
                    );

                    /*
                     * Calculate UI permissions
                     */
                    that._setPermissions(
                        oAuthorizationModel,
                        true
                    );

                    /*
                     * Continue application initialization
                     */
                    that._triggerDependentFunctions();
                },

                function (oError) {

                    console.error(
                        "Failed to get UserContext:",
                        oError
                    );

                    oAuthorizationModel.setProperty(
                        "/loaded",
                        false
                    );

                    that._handleUnauthorizedUser();
                }
            );
        },

        _handleUnauthorizedUser: function () {

            var oAuthorizationModel =
                this.getOwnerComponent()
                    .getModel("authorizationModel");

            console.warn(
                "User is not authorized to access Dealer Portal."
            );

            oAuthorizationModel.setProperty(
                "/authorized",
                false
            );

            this._setPermissions(
                oAuthorizationModel,
                false
            );

            /*
             * Router is still initialized because
             * RouteNotAuthorized is a UI5 route.
             */
            this._initializeApplication();

            this.getOwnerComponent()
                .getRouter()
                .navTo(
                    "RouteNotAuthorized",
                    {},
                    true
                );
        },
        _setPermissions: function (oAuthorizationModel, bAuthorized) {

            if (!bAuthorized) {

                oAuthorizationModel.setProperty(
                    "/permissions",
                    {
                        canViewHome: false,

                        canViewSalesOrder: false,
                        canViewOrderEnquiry: false,
                        canCreateSalesOrder: false,
                        canViewDispatch: false,
                        canViewDeliveryConfirmation: false,
                        canViewStockLotApplication: false,

                        canViewFinance: false,
                        canViewPayments: false,
                        canViewInvoiceStatus: false,
                        canViewClaims: false,
                        canViewClaimsOverview: false,

                        canViewDealerFGStock: false,
                        canViewInvoiceDnCn: false,
                        canViewTestCertificate: false,
                        canViewComplaintStatus: false,

                        canViewStockLot: false,
                        canViewStockLotDashboard: false,
                        canViewStockBidOverview: false,
                        canViewStockBidEvaluation: false,
                        canViewStockBidReport: false
                    }
                );

                return;
            }

            var oPermissions = {

                canViewHome: true,

                /*
                 * SALES ORDER
                 */

                canViewSalesOrder:
                    AuthorizationService.hasAnyScope([
                        "Order.Read",
                        "Order.Create",
                        "Order.Monitor",
                        "SalesOrderAcknowledgement.Read"
                    ]),

                canViewOrderEnquiry:
                    AuthorizationService.hasScope(
                        "Order.Read"
                    ),

                canCreateSalesOrder:
                    AuthorizationService.hasScope(
                        "Order.Create"
                    ),

                /*
                 * DISPATCH
                 */

                canViewDispatch:
                    AuthorizationService.hasScope(
                        "Dispatch.Read"
                    ),

                /*
                 * DELIVERY CONFIRMATION
                 */

                canViewDeliveryConfirmation:
                    AuthorizationService.hasScope(
                        "DeliveryConfirmation.Read"
                    ),

                canViewStockLotApplication:
                    AuthorizationService.hasScope(
                        "StockLot.Bid"
                    ),

                /*
                 * FINANCE
                 */

                canViewFinance:
                    AuthorizationService.hasAnyScope([
                        "Payment.Read",
                        "Payment.Initiate",
                        "Adjustment.Read",
                        "Adjustment.Process",
                        "FinanceOverview.Read",
                        "Invoice.Read"
                    ]),

                /*
                 * PAYMENTS
                 */

                canViewPayments:
                    AuthorizationService.hasScope(
                        "Payment.Read"
                    ),

                /*
                 * INVOICE STATUS
                 */

                canViewInvoiceStatus:
                    AuthorizationService.hasAnyScope([
                        "Invoice.Read",
                        "Adjustment.Read"
                    ]),

                /*
                 * CLAIMS
                 */

                canViewClaims:
                    AuthorizationService.hasScope(
                        "Claim.Read"
                    ),

                canViewClaimsOverview:
                    AuthorizationService.hasScope(
                        "Claim.Read"
                    ),

                /*
                 * DEALER FG STOCK
                 */

                canViewDealerFGStock:
                    AuthorizationService.hasScope(
                        "DealerFGStock.Read"
                    ),

                /*
                 * INVOICE DN/CN
                 */

                canViewInvoiceDnCn:
                    AuthorizationService.hasAnyScope([
                        "Invoice.Read",
                        "Adjustment.Read"
                    ]),

                /*
                 * TEST CERTIFICATE
                 */

                canViewTestCertificate:
                    AuthorizationService.hasScope(
                        "TestCertificate.Read"
                    ),

                /*
                 * COMPLAINT
                 */

                canViewComplaintStatus:
                    AuthorizationService.hasScope(
                        "Complaint.Read"
                    ),

                /*
                 * STOCK LOT
                 */

                canViewStockLot:
                    AuthorizationService.hasAnyScope([
                        "StockLot.Read",
                        "StockLot.Bid"
                    ]),

                canViewStockLotDashboard:
                    AuthorizationService.hasScope(
                        "StockLot.Read"
                    ),

                canViewStockBidOverview:
                    AuthorizationService.hasScope(
                        "StockLot.Read"
                    ),

                canViewStockBidEvaluation:
                    AuthorizationService.hasScope(
                        "StockLot.Bid"
                    ),

                canViewStockBidReport:
                    AuthorizationService.hasScope(
                        "StockLot.Bid"
                    )
            };

            oAuthorizationModel.setProperty(
                "/permissions",
                oPermissions
            );

            console.log(
                "UI permissions:",
                oPermissions
            );
        },

        _triggerDependentFunctions: function () {

            console.log(
                "Authorization completed."
            );

            this.openErpSystemSelectionPopup();
        },

        openErpSystemSelectionPopup: function () {

            var oAuthorizationModel =
                this.getOwnerComponent()
                    .getModel("authorizationModel");

            var aErpSystems =
                oAuthorizationModel.getProperty(
                    "/erpOptions"
                ) || [];

            /*
             * No ERP available
             */
            if (aErpSystems.length === 0) {

                console.warn(
                    "No ERP systems available for the user."
                );

                this._initializeApplication();

                return;
            }

            /*
             * Only one ERP
             */
            if (aErpSystems.length === 1) {

                var sErpCode =
                    aErpSystems[0].code;

                oAuthorizationModel.setProperty(
                    "/selectedErp",
                    sErpCode
                );

                console.log(
                    "ERP automatically selected:",
                    sErpCode
                );

                this._initializeApplication();

                return;
            }

            /*
             * Multiple ERPs
             */
            if (aErpSystems.length > 1) {

                if (!this._oErpSelectionDialog) {

                    this._oErpSelectionDialog =
                        sap.ui.xmlfragment(
                            this.getView().getId(),
                            "com.itc.dealerportal.view.fragments.ErpSystemSelection",
                            this
                        );

                    this.getView().addDependent(
                        this._oErpSelectionDialog
                    );
                }

                this._oErpSelectionDialog.open();
            }
        },
        onErpOptionPress: function (oEvent) {
            const oItem = oEvent.getSource();
            let sErpSystem;

            if (oItem.getId().includes("pspdItem")) {
                sErpSystem = "PSPD";

                this.byId("pspdRadio").setSelected(true);
                this.byId("cppRadio").setSelected(false);

            } else if (oItem.getId().includes("cppItem")) {
                sErpSystem = "CPP";

                this.byId("cppRadio").setSelected(true);
                this.byId("pspdRadio").setSelected(false);
            }

            if (sErpSystem) {
                this._selectErpSystem(sErpSystem);
            }
        },

        onErpSelectionChange: function (oEvent) {
            const oRadioButton = oEvent.getSource();

            if (!oRadioButton.getSelected()) {
                return;
            }

            let sErpSystem;

            if (oRadioButton.getId().includes("pspdRadio")) {
                sErpSystem = "PSPD";
            } else if (oRadioButton.getId().includes("cppRadio")) {
                sErpSystem = "CPP";
            }

            if (sErpSystem) {
                this._selectErpSystem(sErpSystem);
            }
        },

        _selectErpSystem: function (sErpSystem) {

            var oAuthorizationModel =
                this.getOwnerComponent()
                    .getModel("authorizationModel");

            oAuthorizationModel.setProperty(
                "/selectedErp",
                sErpSystem
            );

            console.log(
                "ERP selected:",
                sErpSystem
            );

            if (this._oErpSelectionDialog) {

                this._oErpSelectionDialog.close();
            }

            this._initializeApplication();
        },

        _initializeApplication: function () {

            var oRouter =
                this.getOwnerComponent().getRouter();

            if (this._bRouterInitialized) {

                console.log(
                    "Router already initialized."
                );

                return;
            }

            oRouter.attachRouteMatched(
                this._onRouteMatched,
                this
            );

            oRouter.initialize();

            this._bRouterInitialized = true;

            console.log(
                "Router initialized."
            );
        },
        onMenuButtonPress() {
            var oToolPage = this.byId("toolPage");
            this._setMenuExpanded(!oToolPage.getSideExpanded());
        },

        _setMenuExpanded(bExpanded) {
            this.getOwnerComponent().getModel("mAppViewModel")
                .setProperty("/isMenuExpanded", bExpanded);
            this.byId("toolPage").setSideExpanded(bExpanded);
            this.byId("sideNavigation").setExpanded(bExpanded);
        },

        _onRouteMatched: function (oEvent) {

            var sRouteName =
                oEvent.getParameter("name");

            var oAuthorizationModel =
                this.getOwnerComponent()
                    .getModel("authorizationModel");

            var bAuthorized =
                oAuthorizationModel.getProperty(
                    "/authorized"
                );

            console.log(
                "Route matched:",
                sRouteName,
                "Authorized:",
                bAuthorized
            );

            /*
             * Unauthorized user
             */
            if (
                !bAuthorized &&
                sRouteName !== "RouteNotAuthorized"
            ) {

                console.warn(
                    "Unauthorized user attempted to access:",
                    sRouteName
                );

                this.getOwnerComponent()
                    .getRouter()
                    .navTo(
                        "RouteNotAuthorized",
                        {},
                        true
                    );

                return;
            }

            /*
             * Unauthorized page is always allowed
             */
            if (
                sRouteName === "RouteNotAuthorized"
            ) {
                return;
            }

            /*
             * Check route permission
             */
            if (
                !this._isRouteAuthorized(
                    sRouteName
                )
            ) {

                console.warn(
                    "User is not authorized for route:",
                    sRouteName
                );

                this.getOwnerComponent()
                    .getRouter()
                    .navTo(
                        "RouteNotAuthorized",
                        {},
                        true
                    );

                return;
            }

            console.log(
                "Route authorized:",
                sRouteName
            );
        },

        _closeMobileMenu() {
            if (Device.system.phone) {
                this._setMenuExpanded(false);
            }
        },

        onItemSelect(oEvent) {
            var sKey = oEvent.getParameter("item").getKey();
            var oRouter = this.getOwnerComponent().getRouter();

            if (oRouter.getRoute(sKey)) {
                oRouter.navTo(sKey);
            } else {
                MessageToast.show(this.getText("navigationUnavailable"));
            }

            this._closeMobileMenu();
        },

        onNotificationsPress() {
            MessageToast.show(this.getText("notificationsUnavailable"));
        },

        onAvatarPressed() {
            MessageToast.show(this.getText("profileUnavailable"));
        }

    });
});
