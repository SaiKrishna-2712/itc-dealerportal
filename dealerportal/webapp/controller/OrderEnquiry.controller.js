sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Fragment",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/Dialog",
    "sap/m/Input",
    "sap/m/Label",
    "sap/m/Button",
    "sap/m/MessageBox",
    "sap/m/MessageStrip",
    "sap/ui/core/BusyIndicator",
    "sap/ui/core/format/DateFormat"
], function (Controller, Fragment, JSONModel, Filter, FilterOperator, MessageToast, Dialog, Input, Label, Button, MessageBox, MessageStrip, BusyIndicator, DateFormat) {
    "use strict";

    var MATERIAL_TYPES = [
        "ZHAL",
        "ZFER"
    ];

    var MODULE_NAME = "OrderEnquiry";

    /**
     * Creates the initial form data.
     *
     * @returns {object} Initial form data
     */
    function _createInitialFormData() {
        return {
            bundle: "",
            customer: "",
            location: "",
            material: "",
            materialType: "",
            materialDescription: "",
            materialCode: "",
            packingType: "",
            innerDiameter: "",
            outerDiameter: "",
            width: "",
            length: "",
            orderQuantity: 1
        };
    }

    /**
     * Creates the initial view model data.
     *
     * @returns {object} Initial view data
     */
    function _createInitialViewData() {
        return {
            bundles: [],
            selectedBundleIcon: "sap-icon://unfavorite",
            selectedBundleColor: "#6a6d70",

            customers: [],
            locations: [],
            packingTypes: [],

            form: _createInitialFormData(),

            fields: {
                innerDiameterEnabled: true,
                outerDiameterEnabled: false,
                widthEnabled: true,
                lengthEnabled: true
            },

            inventory: [],
            favourites: [],

            inventoryTitle: "",
            showInventory: false,

            canSearchInventory: false,
            allInventorySelected: false,
            hasSelectedInventory: false,
            canCreateOrder: false
        };
    }

    /**
     * Creates the filter for supported material types.
     *
     * @returns {sap.ui.model.Filter} Material type filter
     */
    function _createMaterialTypeFilter() {
        return new Filter({
            filters: MATERIAL_TYPES.map(
                function (sMaterialType) {
                    return new Filter(
                        "Material_Type",
                        FilterOperator.EQ,
                        sMaterialType
                    );
                }
            ),
            and: false
        });
    }

    return Controller.extend(
        "com.itc.dealerportal.controller.OrderEnquiry",
        {

            /* ========================================================= */
            /* Properties                                                */
            /* ========================================================= */

            _oMaterialValueHelpDialog: null,
            _oMaterialValueHelpInput: null,
            _oSelectedMaterial: null,

            _sPackingMaterial: "",
            _sEditingFavouritePath: "",

            /* ========================================================= */
            /* Lifecycle                                                 */
            /* ========================================================= */

            onInit: function () {
                var oComponent =
                    this.getOwnerComponent();

                var oOrderEnquiryModel =
                    new JSONModel(
                        _createInitialViewData()
                    );

                oOrderEnquiryModel.setSizeLimit(
                    1000
                );

                this.getView().setModel(
                    oOrderEnquiryModel,
                    "orderEnquiry"
                );

                this.getView().setModel(
                    new JSONModel({
                        value: []
                    }),
                    "reelDiameters"
                );

                this._oDealerModel =
                    oComponent.getModel(
                        "customerOdataModel"
                    );

                this._oSalesModel =
                    oComponent.getModel(
                        "salesOdataModel"
                    );

                this._oCodeListModel =
                    oComponent.getModel(
                        "codeListOdataModel"
                    );

                this._oFavouritesModel =
                    oComponent.getModel(
                        "favouritesOdataModel"
                    );

                oComponent
                    .getRouter()
                    .getRoute(
                        "RouteOrderEnquiry"
                    )
                    .attachPatternMatched(
                        this._onRouteMatched,
                        this
                    );
            },

            _onRouteMatched: function () {
                this.onResetForm();

                this._loadCustomers();
                this._loadLocations();
                this._loadReelInnerDiameters();
                this._loadFavourites();
            },

            /* ========================================================= */
            /* Model Helpers                                             */
            /* ========================================================= */

            _getOrderEnquiryModel: function () {
                return this.getView().getModel(
                    "orderEnquiry"
                );
            },

            _getFormData: function () {
                return this
                    ._getOrderEnquiryModel()
                    .getProperty("/form");
            },

            _setModelProperty: function (sPath,vValue) {
                this._getOrderEnquiryModel().setProperty(sPath,vValue);
            },

            _getText: function (sKey) {
                return this
                    .getView()
                    .getModel("i18n")
                    .getResourceBundle()
                    .getText(sKey);
            },

            /* ========================================================= */
            /* Favourites                                                */
            /* ========================================================= */

            _loadFavourites: function () {
                var oDateFormat =
                    DateFormat.getDateInstance({
                        style: "medium"
                    });

                this._oFavouritesModel.read("/Favourites", {

                    headers: {
                        "x-erp": this.getOwnerComponent().getModel("authorizationModel").getProperty("/selectedErp") || "PSPD"
                    },
                    filters: [
                        new Filter("moduleName", FilterOperator.EQ,
                            MODULE_NAME
                        )
                    ],

                    success: function (oData) {
                        var aFavourites =
                            (
                                oData.results ||
                                []
                            ).map(
                                function (
                                    oRow
                                ) {
                                    var sFavouritePath =
                                        "/" +
                                        this
                                            ._oFavouritesModel
                                            .getKey(
                                                oRow
                                            );

                                    return {
                                        bundleKey:
                                            sFavouritePath,

                                        name:
                                            oRow.favouriteName,

                                        customerName:
                                            oRow.customerName,

                                        lastUpdated:
                                            oRow.modifiedAt
                                                ? oDateFormat.format(
                                                    new Date(
                                                        oRow.modifiedAt
                                                    )
                                                )
                                                : "",

                                        form: {
                                            customer:
                                                String(
                                                    oRow.customerId ||
                                                    ""
                                                ),

                                            material:
                                                oRow.materialNumber ||
                                                "",

                                            packingType:
                                                oRow.packingType ||
                                                "",

                                            width:
                                                String(
                                                    Number(
                                                        oRow.width
                                                    ) || ""
                                                ),

                                            length:
                                                String(
                                                    Number(
                                                        oRow.length
                                                    ) || ""
                                                ),

                                            orderQuantity:
                                                Number(
                                                    oRow.orderQuantity
                                                ) || 1
                                        }
                                    };
                                }.bind(this)
                            );

                        var oModel =
                            this._getOrderEnquiryModel();

                        oModel.setProperty(
                            "/favourites",
                            aFavourites
                        );

                        oModel.setProperty(
                            "/bundles",
                            aFavourites.map(
                                function (
                                    oFavourite
                                ) {
                                    return {
                                        key:
                                            oFavourite.bundleKey,

                                        text:
                                            oFavourite.name,

                                        icon:
                                            "sap-icon://favorite"
                                    };
                                }
                            )
                        );

                        this._restoreSelectedFavourite();
                    }.bind(this),

                    error: function () {
                        MessageToast.show(
                            "Unable to load favourites."
                        );
                    }
                }
                );
            },

            _restoreSelectedFavourite: function () {
                var oModel =
                    this._getOrderEnquiryModel();

                var sSelectedBundle =
                    oModel.getProperty(
                        "/form/bundle"
                    );

                if (!sSelectedBundle) {
                    return;
                }

                var aFavourites =
                    oModel.getProperty(
                        "/favourites"
                    ) || [];

                var bFavouriteExists =
                    aFavourites.some(
                        function (oFavourite) {
                            return (
                                oFavourite.bundleKey ===
                                sSelectedBundle
                            );
                        }
                    );

                this._setSelectedBundle("");

                if (bFavouriteExists) {
                    this._setSelectedBundle(
                        sSelectedBundle
                    );
                }
            },

            _setSelectedBundle: function (
                sBundleKey
            ) {
                var oModel =
                    this._getOrderEnquiryModel();

                oModel.setProperty(
                    "/form/bundle",
                    sBundleKey
                );

                oModel.setProperty(
                    "/selectedBundleIcon",
                    sBundleKey
                        ? "sap-icon://favorite"
                        : "sap-icon://unfavorite"
                );

                oModel.setProperty(
                    "/selectedBundleColor",
                    sBundleKey
                        ? "#e3b341"
                        : "#6a6d70"
                );
            },

            onSaveFavourite: function () {
                var oFormData =
                    this._getFormData();

                if (
                    !oFormData.customer ||
                    !oFormData.materialCode ||
                    !oFormData.packingType
                ) {
                    MessageToast.show(
                        "Select customer, material and packing type first."
                    );

                    return;
                }

                this._createFavouriteSaveDialog();

                this._oFavouriteSaveInput.setValue(
                    ""
                );

                this._oFavouriteSaveInput
                    .setValueState("None");

                this._oFavouriteSaveDialog.open();
            },

            _createFavouriteSaveDialog: function () {
                if (this._oFavouriteSaveDialog) {
                    return;
                }

                this._oFavouriteSaveInput =
                    new Input({
                        maxLength: 60,

                        liveChange: function () {
                            this
                                ._oFavouriteSaveInput
                                .setValueState(
                                    "None"
                                );
                        }.bind(this),

                        submit:
                            this
                                .onConfirmSaveFavourite
                                .bind(this)
                    });

                this._oFavouriteSaveDialog =
                    new Dialog({
                        title: this._getText(
                            "saveAsFavourite"
                        ),

                        contentWidth: "28rem",
                        stretchOnPhone: true,

                        content: [
                            new Label({
                                text: this._getText(
                                    "favouriteNameLabel"
                                ),

                                required: true,

                                labelFor:
                                    this
                                        ._oFavouriteSaveInput
                            }),

                            this
                                ._oFavouriteSaveInput,

                            new MessageStrip({
                                text: this._getText(
                                    "favouriteFieldsInfo"
                                ),

                                enableFormattedText:
                                    true,

                                showIcon: true,

                                type:
                                    "Information"
                            }).addStyleClass(
                                "sapUiSmallMarginTop"
                            )
                        ],

                        beginButton:
                            new Button({
                                text:
                                    this._getText(
                                        "save"
                                    ),

                                type:
                                    "Emphasized",

                                press:
                                    this
                                        .onConfirmSaveFavourite
                                        .bind(this)
                            }),

                        endButton:
                            new Button({
                                text:
                                    this._getText(
                                        "cancel"
                                    ),

                                press:
                                    function () {
                                        this
                                            ._oFavouriteSaveDialog
                                            .close();
                                    }.bind(this)
                            })
                    }).addStyleClass(
                        "sapUiContentPadding"
                    );

                this.getView().addDependent(
                    this._oFavouriteSaveDialog
                );
            },

            onConfirmSaveFavourite: function () {
                var oDialog =
                    this._oFavouriteSaveDialog;

                var sFavouriteName =
                    this
                        ._oFavouriteSaveInput
                        .getValue()
                        .trim();

                if (!sFavouriteName) {
                    this
                        ._oFavouriteSaveInput
                        .setValueState(
                            "Error"
                        );

                    return;
                }

                if (oDialog.getBusy()) {
                    return;
                }

                var oModel =
                    this._getOrderEnquiryModel();

                var oFormData =
                    this._getFormData();

                var aCustomers =
                    oModel.getProperty(
                        "/customers"
                    ) || [];

                var oCustomer =
                    aCustomers.find(
                        function (oItem) {
                            return (
                                oItem.key ===
                                oFormData.customer
                            );
                        }
                    );

                var oPayload = {
                    moduleName:
                        MODULE_NAME,

                    favouriteName:
                        sFavouriteName,

                    customerId:
                        oFormData.customer,

                    customerName:
                        oCustomer
                            ? oCustomer.name
                            : "",

                    materialNumber:
                        oFormData.materialCode,

                    packingType:
                        oFormData.packingType,

                    width:
                        Number(
                            oFormData.width
                        ) || 0,

                    length:
                        Number(
                            oFormData.length
                        ) || 0,

                    orderQuantity:
                        Number(
                            oFormData.orderQuantity
                        ) || 1,

                    fullTruck: false
                };

                oDialog.setBusy(true);

                this._oFavouritesModel.create(
                    "/Favourites",
                    oPayload,
                    {
                        success:
                            function (
                                oCreatedFavourite
                            ) {
                                oDialog.setBusy(
                                    false
                                );

                                oDialog.close();

                                this._setSelectedBundle(
                                    "/" +
                                    this
                                        ._oFavouritesModel
                                        .getKey(
                                            oCreatedFavourite
                                        )
                                );

                                this._loadFavourites();

                                MessageToast.show(
                                    this._getText(
                                        "favouriteSaved"
                                    )
                                );
                            }.bind(this),

                        error: function () {
                            oDialog.setBusy(
                                false
                            );

                            MessageToast.show(
                                "Unable to save the favourite."
                            );
                        }.bind(this)
                    }
                );
            },

            onBundleChange: function (oEvent) {
                var oSelectedItem =
                    oEvent.getParameter(
                        "selectedItem"
                    );

                var aFavourites = this._getOrderEnquiryModel().getProperty("/favourites") || [];

                var oFavourite = oSelectedItem && aFavourites.find(function (oItem) {
                                                                            return (
                                                                                oItem.bundleKey ===
                                                                                oSelectedItem.getKey()
                                                                            );
                                                                        }
                                                                    );

                if (oFavourite) {
                    this._applyFavourite(oFavourite);
                } else {
                    this._setSelectedBundle("");
                }
            },

            onManageFavourites: function () {
                this._loadFavourites();

                this.byId(
                    "manageFavouritesDialog"
                ).open();
            },

            onCloseFavourites: function () {
                this.byId(
                    "manageFavouritesDialog"
                ).close();
            },

            onFavouriteSelect: function (oEvent) {
                var oFavourite =
                    oEvent
                        .getSource()
                        .getBindingContext(
                            "orderEnquiry"
                        )
                        .getObject();

                this._applyFavourite(
                    oFavourite
                );

                this.onCloseFavourites();
            },

            _applyFavourite: function (oFavourite) {
                var oModel = this._getOrderEnquiryModel();

                var oCurrentFormData = this._getFormData();

                var oFormData = Object.assign({},oCurrentFormData,oFavourite.form);

                var aCustomers = oModel.getProperty("/customers") || [];

                // var bCustomerAllowed =aCustomers.some(function (oCustomer) {
                //                                             return (
                //                                                 oCustomer.key ===
                //                                                 oFormData.customer
                //                                             );
                //                                         }
                //                                     );

                // if (!bCustomerAllowed) {
                //     oFormData.customer = oCurrentFormData.customer;
                // }

                oModel.setProperty("/form",oFormData);

                this._resetInventoryState();

                this._setSelectedBundle(
                    oFavourite.bundleKey
                );

                var sPackingType =
                    oFormData.packingType;

                this._syncPackingTypes();

                oModel.setProperty(
                    "/form/packingType",
                    sPackingType
                );

                this._updateSelectionState();
            },

            onEditFavourite: function (oEvent) {
                var oFavourite =
                    oEvent
                        .getSource()
                        .getBindingContext(
                            "orderEnquiry"
                        )
                        .getObject();

                this._sEditingFavouritePath =
                    oFavourite.bundleKey;

                this._createFavouriteEditDialog();

                this._oFavouriteEditInput
                    .setValue(
                        oFavourite.name
                    );

                this._oFavouriteEditInput
                    .setValueState("None");

                this._oFavouriteEditDialog.open();
            },

            _createFavouriteEditDialog: function () {
                if (this._oFavouriteEditDialog) {
                    return;
                }

                this._oFavouriteEditInput =
                    new Input({
                        maxLength: 60
                    });

                this._oFavouriteEditDialog =
                    new Dialog({
                        title: this._getText(
                            "editFavouriteTitle"
                        ),

                        contentWidth: "24rem",
                        stretchOnPhone: true,

                        content: [
                            new Label({
                                text: this._getText(
                                    "favouriteNameLabel"
                                ),

                                labelFor:
                                    this
                                        ._oFavouriteEditInput
                            }),

                            this
                                ._oFavouriteEditInput
                        ],

                        beginButton:
                            new Button({
                                text:
                                    this._getText(
                                        "save"
                                    ),

                                type:
                                    "Emphasized",

                                press:
                                    this
                                        .onSaveFavouriteName
                                        .bind(this)
                            }),

                        endButton:
                            new Button({
                                text:
                                    this._getText(
                                        "cancel"
                                    ),

                                press:
                                    function () {
                                        this
                                            ._oFavouriteEditDialog
                                            .close();
                                    }.bind(this)
                            })
                    }).addStyleClass(
                        "sapUiContentPadding"
                    );

                this.getView().addDependent(
                    this._oFavouriteEditDialog
                );
            },

            onSaveFavouriteName: function () {
                var oDialog =
                    this._oFavouriteEditDialog;

                var sFavouriteName =
                    this
                        ._oFavouriteEditInput
                        .getValue()
                        .trim();

                if (!sFavouriteName) {
                    this
                        ._oFavouriteEditInput
                        .setValueState(
                            "Error"
                        );

                    return;
                }

                oDialog.setBusy(true);

                this._oFavouritesModel.update(
                    this._sEditingFavouritePath,
                    {
                        favouriteName:
                            sFavouriteName
                    },
                    {
                        success:
                            function () {
                                oDialog.setBusy(
                                    false
                                );

                                oDialog.close();

                                this._loadFavourites();
                            }.bind(this),

                        error: function () {
                            oDialog.setBusy(
                                false
                            );

                            MessageToast.show(
                                "Unable to update the favourite."
                            );
                        }.bind(this)
                    }
                );
            },

            onDeleteFavourite: function (oEvent) {
                var oFavourite =
                    oEvent
                        .getSource()
                        .getBindingContext(
                            "orderEnquiry"
                        )
                        .getObject();

                var sFavouritePath =
                    oFavourite.bundleKey;

                MessageBox.confirm(
                    this._getText(
                        "deleteFavouriteConfirm"
                    ),
                    {
                        actions: [
                            MessageBox.Action.DELETE,
                            MessageBox.Action.CANCEL
                        ],

                        emphasizedAction:
                            MessageBox.Action.DELETE,

                        onClose:
                            function (sAction) {
                                if (
                                    sAction !==
                                    MessageBox.Action.DELETE
                                ) {
                                    return;
                                }

                                this
                                    ._oFavouritesModel
                                    .remove(
                                        sFavouritePath,
                                        {
                                            success:
                                                function () {
                                                    var sSelectedBundle =
                                                        this
                                                            ._getOrderEnquiryModel()
                                                            .getProperty(
                                                                "/form/bundle"
                                                            );

                                                    if (
                                                        sSelectedBundle ===
                                                        sFavouritePath
                                                    ) {
                                                        this
                                                            ._setSelectedBundle(
                                                                ""
                                                            );
                                                    }

                                                    this._loadFavourites();
                                                }.bind(
                                                    this
                                                ),

                                            error:
                                                function () {
                                                    MessageToast.show(
                                                        "Unable to delete the favourite."
                                                    );
                                                }
                                        }
                                    );
                            }.bind(this)
                    }
                );
            },

            /* ========================================================= */
            /* Customer Data                                             */
            /* ========================================================= */

            _loadCustomers: function () {
                var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
                var sErp = oAuthorizationModel.getProperty("/selectedErp");
                var sPath = "/getLoggedInUserCustomerId";

                this._oDealerModel.read(sPath, {

                    headers: {
                        "x-erp": sErp
                    },

                    success: function (oData) {

                        var oResult = oData.getLoggedInUserCustomerId || oData;

                        var sCustomerId = String(oResult.customerId || "").trim();

                        if (!sCustomerId) {
                            MessageToast.show("No customer is assigned to this user.");

                            return;
                        }
                        this._readCustomers(sCustomerId);
                    }.bind(this),

                    error: function (oError) {
                        MessageToast.show("Unable to load the logged-in customer.");
                    }
                });
            },

            _readCustomers: function (sCustomerId) {
                var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
                var sErp = oAuthorizationModel.getProperty("/selectedErp");

                this._oDealerModel.read("/Customers", {
                    headers: {
                        "x-erp": sErp
                    },

                    filters: [
                        new Filter(
                            "Customer_ID",
                            FilterOperator.EQ,
                            sCustomerId
                        )
                    ],

                    success: function (oData) {
                        var aCustomers = (oData.results || []).map(function (oCustomer) {
                            var sCustomerId = String(oCustomer.Customer_ID || "").trim();

                            var sCustomerName = String(oCustomer.Customer_Name || "").trim();

                            return {
                                key: sCustomerId,

                                name: sCustomerName,

                                text: sCustomerId + " - " + sCustomerName
                            };
                        }
                        );

                        this._setModelProperty("/customers", aCustomers);

                        this._updateSelectionState();
                    }.bind(this),

                    error: function () {
                        MessageToast.show("Unable to load customers.");
                    }
                }
                );
            },

            /* ========================================================= */
            /* Locations and Diameters                                   */
            /* ========================================================= */

            _loadLocations: function () {
                var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
                var sErp = oAuthorizationModel.getProperty("/selectedErp");

                this._oCodeListModel.read(
                    "/Location",
                    {
                        headers: {
                            "x-erp": sErp
                        },
                        success:
                            function (oData) {
                                var aLocations =
                                    (
                                        oData.results ||
                                        []
                                    ).map(
                                        function (
                                            oLocation
                                        ) {
                                            var sLocationCode =
                                                String(
                                                    oLocation.code ||
                                                    ""
                                                );

                                            return {
                                                key:
                                                    sLocationCode,

                                                text:
                                                    oLocation.description ||
                                                    sLocationCode
                                            };
                                        }
                                    );

                                this._setModelProperty(
                                    "/locations",
                                    aLocations
                                );
                            }.bind(this),

                        error: function () {
                            MessageToast.show(
                                "Unable to load requirement locations."
                            );
                        }
                    }
                );
            },

            _loadReelInnerDiameters: function () {
                var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
                var sErp = oAuthorizationModel.getProperty("/selectedErp");
                this._oSalesModel.read("/getReelInnerDiameters", {
                    headers: {
                        "x-erp": sErp
                    },

                    success: function (oData) {
                        var aDiameters = (oData.results || []).map(
                            function (oDiameter) {
                                return {
                                    code: String(
                                        oDiameter.code || ""
                                    ),
                                    description: String(
                                        oDiameter.description || ""
                                    )
                                };
                            }
                        );

                        this.getView()
                            .getModel("reelDiameters")
                            .setProperty(
                                "/value",
                                aDiameters
                            );
                    }.bind(this),

                    error: function () {
                        MessageToast.show(
                            "Unable to load Reel Inner Diameter options."
                        );
                    }
                });
            },

            /* ========================================================= */
            /* Material Value Help                                       */
            /* ========================================================= */

            onMaterialValueHelp: function (
                oEvent
            ) {
                this._oMaterialValueHelpInput =
                    oEvent.getSource();

                if (
                    !this
                        ._oMaterialValueHelpDialog
                ) {
                    this._loadMaterialValueHelp();
                    return;
                }

                this._prepareMaterialValueHelp();

                this
                    ._oMaterialValueHelpDialog
                    .open();
            },

            _loadMaterialValueHelp: function () {
                Fragment.load({
                    id: this.getView().getId(),

                    name:
                        "com.itc.dealerportal.view.fragments.MaterialValueHelp",

                    controller: this

                }).then(
                    function (oDialog) {
                        this
                            ._oMaterialValueHelpDialog =
                            oDialog;

                        this.getView()
                            .addDependent(
                                oDialog
                            );

                        this._prepareMaterialValueHelp();

                        oDialog.open();
                    }.bind(this)
                );
            },

            _prepareMaterialValueHelp:
                function () {
                    var oTable =
                        this.byId(
                            "materialValueHelpTable"
                        );

                    if (!oTable) {
                        return;
                    }

                    this._oSelectedMaterial =
                        null;

                    this._clearMaterialValueHelpSearch();

                    this._applyMaterialValueHelpFilter();

                    oTable.removeSelections(
                        true
                    );
                },

            _applyMaterialValueHelpFilter:
                function () {
                    var oTable =
                        this.byId(
                            "materialValueHelpTable"
                        );

                    var oBinding =
                        oTable.getBinding(
                            "items"
                        );

                    if (!oBinding) {
                        return;
                    }

                    oBinding.filter(
                        _createMaterialTypeFilter(),
                        "Application"
                    );
                },

            onMaterialValueHelpSearch: function (oEvent) {
                var sQuery = oEvent.getParameter("query");

                sQuery = (sQuery || "").trim();

                var oTable = this.byId("materialValueHelpTable");

                var oBinding = oTable.getBinding("items");

                if (!oBinding) {
                    return;
                }

                var aFilters = [_createMaterialTypeFilter()];

                if (sQuery) {
                    aFilters.push(
                        new Filter({
                            filters: [
                                new Filter(
                                    "Material_code",
                                    FilterOperator.EQ,
                                    sQuery
                                )
                            ]
                        })
                    );
                }

                oBinding.filter(
                    new Filter({
                        filters:
                            aFilters,

                        and: true
                    }),
                    "Application"
                );
            },

            onMaterialValueHelpSelectionChange: function (oEvent) {
                var oListItem = oEvent.getParameter("listItem");

                if (!oListItem) {
                    return;
                }

                var oContext = oListItem.getBindingContext(
                    "customerOdataModel"
                );

                if (!oContext) {
                    return;
                }

                var oMaterial = oContext.getObject();

                var sMaterialCode = String(
                    oMaterial.Material_code || ""
                ).trim();

                if (!sMaterialCode) {
                    return;
                }

                this._sMaterialPath = oContext.getPath();

                var oOrderEnquiryModel =
                    this._getOrderEnquiryModel();

                oOrderEnquiryModel.setProperty(
                    "/form/materialCode",
                    sMaterialCode
                );

                oOrderEnquiryModel.setProperty(
                    "/form/materialDescription",
                    oMaterial.Description || ""
                );

                oOrderEnquiryModel.setProperty(
                    "/form/materialType",
                    oMaterial.Material_Type || ""
                );

                this._syncPackingTypes(
                    sMaterialCode,
                    oMaterial
                );

                this._updateSelectionState();

                this._closeMaterialValueHelp();
            },

            _closeMaterialValueHelp: function () {
                if (!this._oMaterialValueHelpDialog) {
                    return;
                }

                this._oMaterialValueHelpDialog.close();
            },

            onMaterialValueHelpCancel: function () {
                this._oSelectedMaterial = null;

                this._oMaterialValueHelpDialog.close();
            },

            onMaterialValueHelpAfterClose:
                function () {
                    this._oSelectedMaterial =
                        null;

                    this._clearMaterialValueHelpSearch();

                    var oTable =
                        this.byId(
                            "materialValueHelpTable"
                        );

                    if (oTable) {
                        oTable.removeSelections(
                            true
                        );
                    }
                },

            _clearMaterialValueHelpSearch:
                function () {
                    var oSearchField =
                        this.byId(
                            "materialValueHelpSearch"
                        );

                    if (oSearchField) {
                        oSearchField.setValue(
                            ""
                        );
                    }
                },

            /* ========================================================= */
            /* Material Dependent Data                                   */
            /* ========================================================= */

            _syncPackingTypes: function () {
                var oModel =
                    this._getOrderEnquiryModel();

                var sMaterial =
                    String(
                        oModel.getProperty(
                            "/form/materialCode"
                        ) || ""
                    ).trim();

                if (
                    sMaterial ===
                    this._sPackingMaterial
                ) {
                    return;
                }

                this._sPackingMaterial =
                    sMaterial;

                this._applyFieldRules(
                    sMaterial
                );

                oModel.setProperty(
                    "/packingTypes",
                    []
                );

                oModel.setProperty(
                    "/form/packingType",
                    ""
                );

                if (!sMaterial) {
                    oModel.setProperty(
                        "/form/materialDescription",
                        ""
                    );

                    oModel.setProperty(
                        "/form/materialType",
                        ""
                    );

                    return;
                }

                // this._loadMaterialDescription(
                //     sMaterial
                // );

                this._loadPackingTypes(
                    sMaterial
                );
            },

            _applyFieldRules: function (
                sMaterial
            ) {
                var sMaterialPrefix =
                    sMaterial
                        .charAt(0)
                        .toUpperCase();

                var oFieldState = {
                    innerDiameterEnabled:
                        sMaterialPrefix !== "S",

                    outerDiameterEnabled:
                        sMaterialPrefix === "R",

                    widthEnabled:
                        true,

                    lengthEnabled:
                        sMaterialPrefix !== "R"
                };

                var oModel =
                    this._getOrderEnquiryModel();

                oModel.setProperty(
                    "/fields",
                    oFieldState
                );

                Object.keys(
                    oFieldState
                ).forEach(
                    function (
                        sFieldState
                    ) {
                        if (
                            !oFieldState[
                            sFieldState
                            ]
                        ) {
                            var sFormField =
                                sFieldState.replace(
                                    "Enabled",
                                    ""
                                );

                            oModel.setProperty(
                                "/form/" +
                                sFormField,
                                ""
                            );
                        }
                    }
                );
            },

            _loadMaterialDescription:
                function (
                    sMaterial
                ) {
                    var that = this;
                    var oModel =
                        this._getOrderEnquiryModel();
                    var oAuthorizationModel = this.getOwnerComponent().getModel("authorizationModel");
                    var sErp = oAuthorizationModel.getProperty("/selectedErp");

                    this._oDealerModel.read(
                        "/Materials",
                        {
                            headers: {
                                "x-erp": sErp
                            },
                            filters: [
                                new Filter(
                                    "Material_code",
                                    FilterOperator.EQ,
                                    sMaterial
                                )
                            ],

                            success:
                                function (
                                    oData
                                ) {
                                    if (
                                        sMaterial !==
                                        this
                                            ._sPackingMaterial
                                    ) {
                                        return;
                                    }

                                    var oMaterial =
                                        (
                                            oData.results ||
                                            []
                                        )[0];

                                    oModel.setProperty(
                                        "/form/materialDescription",
                                        oMaterial
                                            ? oMaterial.Description
                                            : ""
                                    );

                                    if (
                                        oMaterial &&
                                        oMaterial.Material_Type
                                    ) {
                                        oModel.setProperty(
                                            "/form/materialType",
                                            oMaterial.Material_Type
                                        );
                                    }
                                }.bind(this),

                            error:
                                function () {
                                    MessageToast.show(
                                        "Unable to load the material description."
                                    );
                                }
                        }
                    );
                },

            _loadPackingTypes:
                function (
                    sMaterial
                ) {
                    this._oCodeListModel.callFunction(
                        "/getPackingTypesByMaterialCode",
                        {
                            method: "GET",

                            urlParameters: {
                                materialCode:
                                    sMaterial
                            },

                            success:
                                function (
                                    oData
                                ) {
                                    if (
                                        sMaterial !==
                                        this
                                            ._sPackingMaterial
                                    ) {
                                        return;
                                    }

                                    var aPackingTypes =
                                        (
                                            oData.results ||
                                            []
                                        ).map(
                                            function (
                                                oPackingType
                                            ) {
                                                return {
                                                    key:
                                                        String(
                                                            oPackingType.code ||
                                                            ""
                                                        ),

                                                    text:
                                                        String(
                                                            oPackingType.description ||
                                                            oPackingType.code ||
                                                            ""
                                                        )
                                                };
                                            }
                                        );

                                    this._setModelProperty(
                                        "/packingTypes",
                                        aPackingTypes
                                    );
                                }.bind(this),

                            error:
                                function () {
                                    MessageToast.show(
                                        "Unable to load packing types."
                                    );
                                }
                        }
                    );
                },

            /* ========================================================= */
            /* Page Actions                                              */
            /* ========================================================= */

            onBack: function () {
                this.getOwnerComponent()
                    .getRouter()
                    .navTo(
                        "RouteSalesOrderManagement"
                    );
            },

            onResetForm: function () {
                var oModel =
                    this._getOrderEnquiryModel();

                oModel.setProperty(
                    "/form",
                    _createInitialFormData()
                );

                this._setSelectedBundle("");

                this._resetInventoryState();

                this._sPackingMaterial = "";

                this._syncPackingTypes();

                this._updateSelectionState();
            },

            _resetInventoryState:
                function () {
                    var oModel =
                        this._getOrderEnquiryModel();

                    oModel.setProperty(
                        "/inventory",
                        []
                    );

                    oModel.setProperty(
                        "/showInventory",
                        false
                    );

                    oModel.setProperty(
                        "/inventoryTitle",
                        ""
                    );

                    oModel.setProperty(
                        "/allInventorySelected",
                        false
                    );

                    oModel.setProperty(
                        "/hasSelectedInventory",
                        false
                    );
                },

            onShowFinishedInventory:
                function () {
                    this._setModelProperty(
                        "/inventory",
                        []
                    );

                    this._updateSelectionState();

                    this._showInventory(
                        this._getText(
                            "finishedInventory"
                        )
                    );
                },

            onShowSheetingMaterials:
                function () {
                    var oModel =
                        this._getOrderEnquiryModel();

                    var oFormData =
                        this._getFormData();

                    var aFilterValues = [
                        [
                            "Material",
                            oFormData.materialCode
                        ],
                        [
                            "Plant",
                            oFormData.location
                        ],
                        [
                            "PACK_TYPE",
                            oFormData.packingType
                        ],
                        [
                            "INN_DIA",
                            oFormData.innerDiameter
                        ],
                        [
                            "OUT_DIA",
                            oFormData.outerDiameter
                        ]
                    ];

                    var aFilters =
                        aFilterValues
                            .filter(
                                function (
                                    aFilterValue
                                ) {
                                    return Boolean(
                                        aFilterValue[1]
                                    );
                                }
                            )
                            .map(
                                function (
                                    aFilterValue
                                ) {
                                    return new Filter(
                                        aFilterValue[0],
                                        FilterOperator.EQ,
                                        String(
                                            aFilterValue[1]
                                        )
                                    );
                                }
                            );

                    BusyIndicator.show(0);

                    this._oDealerModel.read(
                        "/Material_sheet_invSet",
                        {
                            filters:
                                aFilters,

                            success:
                                function (
                                    oData
                                ) {
                                    BusyIndicator.hide();

                                    var aInventory =
                                        (
                                            oData.results ||
                                            []
                                        ).map(
                                            function (
                                                oRow
                                            ) {
                                                return {
                                                    selected:
                                                        false,

                                                    material:
                                                        oRow.Material,

                                                    length:
                                                        oRow.LENGTH,

                                                    innerDiameter:
                                                        oRow.INN_DIA,

                                                    outerDiameter:
                                                        oRow.OUT_DIA,

                                                    batchQuantity:
                                                        oRow.ORD_QTY,

                                                    packingType:
                                                        oRow.PACK_TYPE
                                                };
                                            }
                                        );

                                    oModel.setProperty(
                                        "/inventory",
                                        aInventory
                                    );

                                    this._updateSelectionState();

                                    this._showInventory(
                                        this._getText(
                                            "materialForSheetingTitle"
                                        )
                                    );
                                }.bind(this),

                            error:
                                function () {
                                    BusyIndicator.hide();

                                    MessageToast.show(
                                        "Unable to load materials for sheeting."
                                    );
                                }
                        }
                    );
                },

            _showInventory: function (
                sTitle
            ) {
                var oModel =
                    this._getOrderEnquiryModel();

                var bCanSearchInventory =
                    oModel.getProperty(
                        "/canSearchInventory"
                    );

                if (!bCanSearchInventory) {
                    return;
                }

                var aInventory =
                    oModel.getProperty(
                        "/inventory"
                    ) || [];

                oModel.setProperty(
                    "/inventoryTitle",
                    sTitle +
                    " (" +
                    aInventory.length +
                    ")"
                );

                oModel.setProperty(
                    "/showInventory",
                    true
                );
            },

            onFormChange: function () {
                this._syncPackingTypes();
                this._updateSelectionState();
            },

            /* ========================================================= */
            /* Inventory                                                 */
            /* ========================================================= */

            onSelectAllInventory:
                function (oEvent) {
                    var bSelected =
                        oEvent.getParameter(
                            "selected"
                        );

                    var oModel =
                        this._getOrderEnquiryModel();

                    var aInventory =
                        oModel.getProperty(
                            "/inventory"
                        ) || [];

                    aInventory.forEach(
                        function (
                            oInventoryItem
                        ) {
                            oInventoryItem.selected =
                                bSelected;
                        }
                    );

                    oModel.refresh(true);

                    this._updateSelectionState();
                },

            onInventorySelectionChange:
                function () {
                    this._updateSelectionState();
                },

            _updateSelectionState:
                function () {
                    var oModel =
                        this._getOrderEnquiryModel();

                    var aInventory =
                        oModel.getProperty(
                            "/inventory"
                        ) || [];

                    var bAnyInventorySelected =
                        aInventory.some(
                            function (
                                oInventoryItem
                            ) {
                                return (
                                    oInventoryItem.selected
                                );
                            }
                        );

                    var bAllInventorySelected =
                        aInventory.length > 0 &&
                        aInventory.every(
                            function (
                                oInventoryItem
                            ) {
                                return (
                                    oInventoryItem.selected
                                );
                            }
                        );

                    var oFormData =
                        this._getFormData();

                    var bFormComplete =
                        Boolean(
                            oFormData.customer &&
                            oFormData.location &&
                            oFormData.materialCode &&
                            oFormData.packingType
                        );

                    oModel.setProperty(
                        "/canSearchInventory",
                        bFormComplete
                    );

                    oModel.setProperty(
                        "/hasSelectedInventory",
                        bAnyInventorySelected
                    );

                    oModel.setProperty(
                        "/allInventorySelected",
                        bAllInventorySelected
                    );

                    oModel.setProperty(
                        "/canCreateOrder",
                        Boolean(
                            bAnyInventorySelected &&
                            bFormComplete
                        )
                    );
                },

            /* ========================================================= */
            /* Order                                                      */
            /* ========================================================= */

            onMoveToOrder: function () {
                MessageToast.show(
                    this._getText(
                        "materialsAddedToOrder"
                    )
                );
            },

            onCreateOrder: function () {
                MessageToast.show(
                    this._getText(
                        "orderEnquiryCreated"
                    )
                );
            }
        }
    );
});