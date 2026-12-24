
sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "com/itc/dealerportal/utils/service/AuthorizationService"
], (BaseController, Device, MessageToast, AuthorizationService) => {
    "use strict";

    var SESSION_STORAGE_KEY = "itcDealerPortal.selectedErp";

    return BaseController.extend("com.itc.dealerportal.controller.App", {

        _bRouterInitialized: false,

        onInit() {
            var mAppViewModel = this.getOwnerComponent().getModel("mAppViewModel");
            mAppViewModel.setProperty("/isMenuExpanded", false);
            this.getCurrentUserDetails(this);
        },

        getCurrentUserDetails: function (controller) {
            var that = this;
            var sUrl = "/user-api/attributes";
            var oUserModel = this.getOwnerComponent().getModel("userModel");
            var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
            const oErpMapping = {
                CPP: {
                    code: "CPP",
                    label: "CPP",
                    service: "ERP_CPP"
                },
                PSPD: {
                    code: "PSPD",
                    label: "PSPD",
                    service: "ERP_PSPD"
                }
            };

            this.doAjax(sUrl, "GET", null, function (oData) {
                // Create initials
                const initials = `${oData.firstname?.[0] || ""}${oData.lastname?.[0] || ""}`.toUpperCase();

                // Create and set user model
                var oUserData = {
                    fullName: `${oData.firstname || ""} ${oData.lastname || ""}`,
                    email: oData.email || "",
                    initials: initials,
                    firstname: oData.firstname,
                    userName: `${oData.lastname || ""} ${oData.firstname || ""}`
                };
                oUserModel.setData(oUserData);
                var aDivision = oData.Division || "NA";

                aDivision = aDivision[0].split(",").map(s => s.trim()).filter(Boolean);

                const aErpOptions = aDivision
                    .map(sDivision => oErpMapping[sDivision])
                    .filter(Boolean)
                    .map(oErp => ({
                        ...oErp,
                        enabled: true
                    }));

                oAuthorizationModel.setProperty("/erpOptions", aErpOptions);

                // Update avatar initials dynamically
                const oAvatar = controller.byId("profileAvatar");
                if (oAvatar) {
                    oAvatar.setInitials(initials);
                }
                console.log(oData);

                that.getUserRoleDetails();


            }, function (oError) {
                console.log(oError);
            });
        },

        // =====================================================
        // Get User Authorization Details
        // =====================================================

        getUserRoleDetails: function () {

            var that = this;

            var oAuthorizationModel =
                this.getOwnerComponent()
                    .getModel("authorizationModel");

            var oErpOptions = oAuthorizationModel.getProperty("/erpOptions") || [];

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

                        permissions: {},

                        erpOptions: oErpOptions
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
                     * User is authorized
                     */
                    oAuthorizationModel.setProperty(
                        "/authorized",
                        true
                    );

                    /*
                     * Initialize authorization service
                     */
                    AuthorizationService.initialize(
                        oData
                    );

                    
                    /*
                    * Calculate UI permissions
                    */

                    that._loadClaimsLockStatus(function (bClaimsLocked) {

                        that._setPermissions(
                            oAuthorizationModel,
                            true,
                            bClaimsLocked
                        );

                    });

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

        _loadClaimsLockStatus: function (fnCallback) {
            var that = this;

            var oDataModel = this.getOwnerComponent()
                .getModel("portalLockOdataModel");

            var oAuthorizationModel = this.getOwnerComponent()
                .getModel("authorizationModel");

            var sErp = oAuthorizationModel.getProperty("/selectedErp");

            var sPath = "/getLockedStatus";

            oDataModel.read(sPath, {

                headers: {
                    "x-erp": sErp
                },

                success: function (oData) {

                    var bClaimsLocked =
                        oData &&
                        oData.getLockedStatus &&
                        oData.getLockedStatus.isLocked === true;

                    oAuthorizationModel.setProperty(
                        "/claimsLocked",
                        bClaimsLocked
                    );

                    oAuthorizationModel.setProperty(
                        "/portalLock",
                        {
                            startDateTime: oData.getLockedStatus &&
                                oData.getLockedStatus.startDateTime,

                            endDateTime: oData.getLockedStatus &&
                                oData.getLockedStatus.endDateTime
                        }
                    );

                    console.log(
                        "Claims lock status:",
                        bClaimsLocked
                    );

                    if (fnCallback) {
                        fnCallback(bClaimsLocked);
                    }
                },

                error: function (oError) {

                    console.error(
                        "Failed to get claims lock status:",
                        oError
                    );

                    // Fail closed
                    var bClaimsLocked = true;

                    oAuthorizationModel.setProperty(
                        "/claimsLocked",
                        bClaimsLocked
                    );

                    if (fnCallback) {
                        fnCallback(bClaimsLocked);
                    }
                }
            });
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
                false, false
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
        _setPermissions: function (oAuthorizationModel, bAuthorized, bClaimsLocked) {

            if (!bAuthorized) {

                oAuthorizationModel.setProperty(
                    "/permissions",
                    {
                        canViewHome: false,

                        canViewSalesOrder: false,
                        canCreateOrderEnquiry: false,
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

                canCreateOrderEnquiry:
                    AuthorizationService.hasScope(
                        "Order.Create"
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
                    AuthorizationService.hasScope("Claim.Submit") && !bClaimsLocked,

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
                    ),

                canViewClaimFlag:
                    AuthorizationService.hasScope(
                        "Claim.PortalLock"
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

            var sSelectedErp = this._getValueFromSession(SESSION_STORAGE_KEY);

            if (sSelectedErp) {
                console.log(
                    "ERP already selected in session:",
                    sSelectedErp
                );

                this._selectErpSystem(sSelectedErp);

                return;
            }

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

                this._handleUnauthorizedUser();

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

                this._selectErpSystem(sErpCode);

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

            var oItem = oEvent.getSource();

            var oContext =
                oItem.getBindingContext("authorizationModel");

            if (!oContext) {
                console.warn(
                    "ERP binding context not found."
                );

                return;
            }

            var oErpData =
                oContext.getObject();

            if (!oErpData) {
                return;
            }

            /*
             * Ignore disabled ERP options
             */
            if (oErpData.enabled === false) {
                return;
            }

            var sErpSystem =
                oErpData.code;

            console.log(
                "ERP option selected:",
                oErpData
            );

            /*
             * Select ERP
             */
            this._selectErpSystem(
                sErpSystem
            );
        },
        onErpSelectionChange: function (oEvent) {

            var oRadioButton =
                oEvent.getSource();

            /*
             * Only process the selected radio button.
             */
            if (!oRadioButton.getSelected()) {
                return;
            }

            var oContext =
                oRadioButton.getBindingContext(
                    "authorizationModel"
                );

            if (!oContext) {

                console.warn(
                    "ERP binding context not found."
                );

                return;
            }

            var oErpData =
                oContext.getObject();

            if (!oErpData) {
                return;
            }

            /*
             * Ignore disabled ERP
             */
            if (oErpData.enabled === false) {
                return;
            }

            var sErpSystem =
                oErpData.code;

            console.log(
                "ERP radio selected:",
                oErpData
            );

            this._selectErpSystem(
                sErpSystem
            );
        },

        _selectErpSystem: function (sErpSystem) {

            if (!sErpSystem) {
                return;
            }

            var oAuthorizationModel =
                this.getOwnerComponent()
                    .getModel("authorizationModel");

            /*
             * Store in authorization model
             */
            oAuthorizationModel.setProperty(
                "/selectedErp",
                sErpSystem
            );

            console.log(
                "ERP selected:",
                sErpSystem
            );

            /*
             * Persist for current browser session
             */
            this._setSelectedErpInSession(
                sErpSystem
            );

            /*
             * Persist backend preference if required
             */
            this._updateErpPreference(
                sErpSystem
            );

            /*
             * Close dialog
             */
            if (this._oErpSelectionDialog) {

                this._oErpSelectionDialog.close();
            }

            this._initializeApplication();

        },

        _updateErpPreference: function (sErpSystem) {
            var oPayload = { "erp": sErpSystem };
            var sUrl =
                "pspd_routing/odata/v2/portal/updateErpPreference";

            this.doAjax(
                sUrl,
                "POST",
                oPayload,

                function (oData) {
                },

                function (oError) {
                }
            );
        },

        _setSelectedErpInSession: function (sErpCode) {

            if (!sErpCode) {
                return;
            }

            sessionStorage.setItem(
                SESSION_STORAGE_KEY,
                sErpCode
            );

            console.log(
                "ERP stored in session:",
                sErpCode
            );

        },

        _getValueFromSession: function () {

            return sessionStorage.getItem(
                SESSION_STORAGE_KEY
            );
        },

        _clearSelectedErpFromSession: function () {

            sessionStorage.removeItem(
                SESSION_STORAGE_KEY
            );

            console.log(
                "Selected ERP removed from session."
            );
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
