sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/Dialog",
    "sap/m/Input",
    "sap/m/Label",
    "sap/m/Button",
    "sap/m/MessageBox"
], function (Controller, JSONModel, Filter, FilterOperator, MessageToast, Dialog, Input, Label, Button, MessageBox) {
    "use strict";

    function createForm() {
        return {
            bundle: "",
            customer: "",
            location: "",
            material: "",
            materialDescription: "",
            packingType: "",
            innerDiameter: "",
            outerDiameter: "",
            width: "",
            length: "",
            orderQuantity: 1
        };
    }

    function createViewData() {
        return {
            bundles: [],
            selectedBundleIcon: "sap-icon://unfavorite",
            selectedBundleColor: "#6a6d70",
            customers: [],
            locations: [],
            packingTypes: [],
            form: createForm(),
            inventory: [],
            favorites: [],
            inventoryTitle: "",
            showInventory: false,
            canSearchInventory: false,
            allInventorySelected: false,
            hasSelectedInventory: false,
            canCreateOrder: false
        };
    }

    return Controller.extend("com.itc.dealerportal.controller.OrderEnquiry", {
        onInit: function () {
            this.getView().setModel(new JSONModel(createViewData()), "oe");
            this.getView().setModel(new JSONModel({ value: [] }), "reelDiameters");

            this._sCustomerId = "";
            this._oDealerModel = this.getOwnerComponent().getModel("customerOdataModel");
            this._oSalesModel = this.getOwnerComponent().getModel("salesOdataModel");

            this.getOwnerComponent().getRouter()
                .getRoute("RouteOrderEnquiry")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        onExit: function () {
            this._oDealerModel.destroy();
            this._oSalesModel.destroy();
        },

        _createODataModel: function (sUrl) {
            var oModel = new ODataModel(sUrl, { useBatch: false });
            oModel.attachMetadataFailed(function () {
                MessageToast.show("Unable to connect to service: " + sUrl);
            });
            return oModel;
        },

        _onRouteMatched: function () {
            this._loadCustomers();
            this._loadReelInnerDiameters();
        },

        _loadCustomers: function () {
            this._oDealerModel.callFunction("/getLoggedInUserCustomerId", {
                method: "GET",
                success: function (oData) {
                    var oResult = oData.getLoggedInUserCustomerId || oData;
                    var sCustomerId = String(oResult.customerId || "").trim();
                    if (!sCustomerId) {
                        MessageToast.show("No customer is assigned to this user.");
                        return;
                    }
                    this._sCustomerId = sCustomerId;
                    this._readCustomers(sCustomerId);
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load the logged-in customer.");
                }
            });
        },

        _readCustomers: function (sCustomerId) {
            this._oDealerModel.read("/Customers", {
                filters: [new Filter("Customer_ID", FilterOperator.EQ, sCustomerId)],
                success: function (oData) {
                    var aCustomers = (oData.results || []).map(function (oCustomer) {
                        var sId = String(oCustomer.Customer_ID || "").trim();
                        return {
                            key: sId,
                            text: sId + " - " + (oCustomer.Customer_Name || ""),
                            email: oCustomer.Customer_email || ""
                        };
                    });
                    var oModel = this.getView().getModel("oe");
                    oModel.setProperty("/customers", aCustomers);

                    var bHasOwnCustomer = aCustomers.some(function (oCustomer) {
                        return oCustomer.key === sCustomerId;
                    });
                    if (bHasOwnCustomer && !oModel.getProperty("/form/customer")) {
                        oModel.setProperty("/form/customer", sCustomerId);
                    }
                    this._updateSelectionState();
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load customers.");
                }
            });
        },

        _loadReelInnerDiameters: function () {
            this._oSalesModel.callFunction("/getReelInnerDiameters", {
                method: "GET",
                success: function (oData) {
                    var aDiameters = (oData.results || []).map(function (oDiameter) {
                        return {
                            code: String(oDiameter.code || ""),
                            description: String(oDiameter.description || "")
                        };
                    });
                    this.getView().getModel("reelDiameters").setProperty("/value", aDiameters);
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load Reel Inner Diameter options.");
                }
            });
        },

        _text: function (sKey) {
            return this.getView().getModel("i18n").getResourceBundle().getText(sKey);
        },

        onBack: function () {
            this.getOwnerComponent().getRouter().navTo("RouteSalesOrderManagement");
        },

        onBundleChange: function (oEvent) {
            var oItem = oEvent.getParameter("selectedItem");
            var sIcon = oItem && oItem.getIcon ? oItem.getIcon() : "sap-icon://unfavorite";
            var oModel = this.getView().getModel("oe");
            oModel.setProperty("/selectedBundleIcon", sIcon);
            oModel.setProperty("/selectedBundleColor", sIcon === "sap-icon://favorite" ? "#e3b341" : "#6a6d70");
        },

        onManageFavourites: function () {
            this.byId("manageFavouritesDialog").open();
        },

        onCloseFavourites: function () {
            this.byId("manageFavouritesDialog").close();
        },

        onFavouriteSelect: function (oEvent) {
            var oFavorite = oEvent.getSource().getBindingContext("oe").getObject();
            var oModel = this.getView().getModel("oe");
            var oCurrentForm = oModel.getProperty("/form");
            var oForm = Object.assign({}, oCurrentForm, oFavorite.form, {
                bundle: oFavorite.bundleKey,
                orderQuantity: oCurrentForm.orderQuantity
            });
            oModel.setProperty("/form", oForm);
            oModel.setProperty("/showInventory", false);

            var oBundle = (oModel.getProperty("/bundles") || []).find(function (oItem) {
                return oItem.key === oFavorite.bundleKey;
            });
            if (oBundle) {
                oModel.setProperty("/selectedBundleIcon", oBundle.icon);
                oModel.setProperty("/selectedBundleColor", oBundle.icon === "sap-icon://favorite" ? "#e3b341" : "#6a6d70");
            }
            this._updateSelectionState();
            this.onCloseFavourites();
        },

        onEditFavourite: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("oe");
            this._sEditingFavouritePath = oContext.getPath();
            var oFavorite = oContext.getObject();

            if (!this._oFavouriteEditInput) {
                this._oFavouriteEditInput = new Input({ value: oFavorite.name, maxLength: 60 });
                this._oFavouriteEditDialog = new Dialog({
                    title: this._text("editFavouriteTitle"),
                    contentWidth: "24rem",
                    stretchOnPhone: true,
                    content: [
                        new Label({ text: this._text("favouriteNameLabel"), labelFor: this._oFavouriteEditInput }),
                        this._oFavouriteEditInput
                    ],
                    beginButton: new Button({
                        text: this._text("save"),
                        type: "Emphasized",
                        press: this.onSaveFavouriteName.bind(this)
                    }),
                    endButton: new Button({
                        text: this._text("cancel"),
                        press: function () { this._oFavouriteEditDialog.close(); }.bind(this)
                    })
                });
                this.getView().addDependent(this._oFavouriteEditDialog);
            }
            this._oFavouriteEditInput.setValue(oFavorite.name);
            this._oFavouriteEditDialog.open();
        },

        onSaveFavouriteName: function () {
            var sName = this._oFavouriteEditInput.getValue().trim();
            if (!sName) {
                this._oFavouriteEditInput.setValueState("Error");
                return;
            }
            this._oFavouriteEditInput.setValueState("None");

            var oModel = this.getView().getModel("oe");
            var oFavorite = oModel.getProperty(this._sEditingFavouritePath);
            oFavorite.name = sName;
            oModel.setProperty(this._sEditingFavouritePath, oFavorite);
            (oModel.getProperty("/bundles") || []).forEach(function (oBundle) {
                if (oBundle.key === oFavorite.bundleKey) {
                    oBundle.text = sName;
                }
            });
            oModel.refresh(true);
            this._oFavouriteEditDialog.close();
        },

        onDeleteFavourite: function (oEvent) {
            var sPath = oEvent.getSource().getBindingContext("oe").getPath();
            var oModel = this.getView().getModel("oe");
            var oFavorite = oModel.getProperty(sPath);
            MessageBox.confirm(this._text("deleteFavouriteConfirm"), {
                actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.DELETE,
                onClose: function (sAction) {
                    if (sAction !== MessageBox.Action.DELETE) {
                        return;
                    }
                    var aFavorites = oModel.getProperty("/favorites").slice();
                    aFavorites.splice(Number(sPath.split("/").pop()), 1);
                    oModel.setProperty("/favorites", aFavorites);

                    var aBundles = oModel.getProperty("/bundles") || [];
                    var bStillFavorite = aFavorites.some(function (oItem) { return oItem.bundleKey === oFavorite.bundleKey; });
                    aBundles.forEach(function (oBundle) {
                        if (oBundle.key === oFavorite.bundleKey && !bStillFavorite) {
                            oBundle.icon = "sap-icon://unfavorite";
                        }
                    });
                    oModel.refresh(true);
                    if (oModel.getProperty("/form/bundle") === oFavorite.bundleKey && !bStillFavorite) {
                        oModel.setProperty("/selectedBundleIcon", "sap-icon://unfavorite");
                        oModel.setProperty("/selectedBundleColor", "#6a6d70");
                    }
                }
            });
        },

        onSaveFavourite: function () {
            MessageToast.show(this._text("favouriteSaved"));
        },

        onMaterialValueHelp: function () {
            MessageToast.show(this._text("materialValueHelp"));
        },

        onResetForm: function () {
            var oModel = this.getView().getModel("oe");
            var oForm = createForm();
            var bHasOwnCustomer = oModel.getProperty("/customers").some(function (oCustomer) {
                return oCustomer.key === this._sCustomerId;
            }.bind(this));
            oForm.customer = bHasOwnCustomer ? this._sCustomerId : "";

            oModel.setProperty("/form", oForm);
            oModel.setProperty("/inventory", []);
            oModel.setProperty("/showInventory", false);
            this._updateSelectionState();
        },

        onShowFinishedInventory: function () {
            this._showInventory(this._text("finishedInventory"));
        },

        onShowSheetingMaterials: function () {
            this._showInventory(this._text("materialForSheetingTitle"));
        },

        _showInventory: function (sTitle) {
            var oModel = this.getView().getModel("oe");
            if (!oModel.getProperty("/canSearchInventory")) {
                return;
            }
            oModel.setProperty("/inventoryTitle", sTitle + " (" + oModel.getProperty("/inventory").length + ")");
            oModel.setProperty("/showInventory", true);
        },

        onFormChange: function () {
            this._updateSelectionState();
        },

        onSelectAllInventory: function (oEvent) {
            var bSelected = oEvent.getParameter("selected");
            var oModel = this.getView().getModel("oe");
            (oModel.getProperty("/inventory") || []).forEach(function (oItem) {
                oItem.selected = bSelected;
            });
            oModel.refresh(true);
            this._updateSelectionState();
        },

        onInventorySelectionChange: function () {
            this._updateSelectionState();
        },

        _updateSelectionState: function () {
            var oModel = this.getView().getModel("oe");
            var aInventory = oModel.getProperty("/inventory") || [];
            var bAnySelected = aInventory.some(function (oItem) { return oItem.selected; });
            var bAllSelected = aInventory.length > 0 && aInventory.every(function (oItem) { return oItem.selected; });
            var oForm = oModel.getProperty("/form");
            var bFormComplete = Boolean(oForm.customer && oForm.location && oForm.material && oForm.packingType);
            oModel.setProperty("/canSearchInventory", bFormComplete);
            oModel.setProperty("/hasSelectedInventory", bAnySelected);
            oModel.setProperty("/allInventorySelected", bAllSelected);
            oModel.setProperty("/canCreateOrder", Boolean(bAnySelected && bFormComplete));
        },

        onMoveToOrder: function () {
            MessageToast.show(this._text("materialsAddedToOrder"));
        },

        onCreateOrder: function () {
            MessageToast.show(this._text("orderEnquiryCreated"));
        }
    });
});