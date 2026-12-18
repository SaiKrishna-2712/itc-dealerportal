sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/Dialog",
    "sap/m/Input",
    "sap/m/Label",
    "sap/m/Button",
    "sap/m/MessageBox"
], function (Controller, JSONModel, MessageToast, Dialog, Input, Label, Button, MessageBox) {
    "use strict";

    function createModelData() {
        return {
            bundles: [
                { key: "standard", text: "Standard Sheet Bundle", icon: "sap-icon://favorite" },
                { key: "full-reel", text: "Full Reel Order", icon: "sap-icon://unfavorite" },
                { key: "bulk-sheet-1", text: "Bulk Sheet Order", icon: "sap-icon://unfavorite" },
                { key: "bulk-sheet-2", text: "Bulk Sheet Order", icon: "sap-icon://unfavorite" },
                { key: "bulk-sheet-3", text: "Bulk Sheet Order", icon: "sap-icon://unfavorite" }
            ],
            selectedBundleIcon: "sap-icon://favorite",
            selectedBundleColor: "#e3b341",
            customers: [
                { key: "42-CH JAVA & COMPANY", text: "42-CH JAVA & COMPANY" },
                { key: "43-ACME TRADERS", text: "43-ACME TRADERS" },
                { key: "CH JAVA & COMPANY", text: "CH JAVA & COMPANY" }
            ],
            locations: [
                { key: "2000-BCM", text: "2000 - BCM" },
                { key: "2100-BCM", text: "2100 - BCM" }
            ],
            packingTypes: [
                { key: "sheet-bundles", text: "Sheet in Bundles" },
                { key: "typed-text", text: "Typed text" }
            ],
            form: {
                bundle: "standard",
                customer: "",
                location: "",
                material: "SCLHS0230 - CARTE LUMINA...",
                materialDescription: "SCLHS0230 - CARTE LUMINA HARD SIZED...",
                packingType: "typed-text",
                innerDiameter: "",
                outerDiameter: "",
                width: "58.5",
                length: "63.5",
                orderQuantity: 50
            },
            inventory: [
                { material: "RBCXB0300", length: "12A", innerDiameter: "130", outerDiameter: "", batchQuantity: "745", machineId: "BPM5", packingType: "NRP", batchNumber: "005623433", bundleNumber: "90809809809", selected: false },
                { material: "RBCXB0300", length: "12A", innerDiameter: "130", outerDiameter: "", batchQuantity: "891", machineId: "BPM5", packingType: "NRP", batchNumber: "005623433", bundleNumber: "90809809809", selected: false },
                { material: "RBCXB0300", length: "12A", innerDiameter: "130", outerDiameter: "", batchQuantity: "891", machineId: "BPM5", packingType: "NRP", batchNumber: "005623433", bundleNumber: "90809809809", selected: false }
            ],
            favorites: [
                {
                    name: "Standard Sheet Bundle",
                    bundleKey: "standard",
                    customerName: "42-CH JAVA & COMPANY",
                    lastUpdated: "20-Oct-2026",
                    form: {
                        customer: "42-CH JAVA & COMPANY", location: "2000-BCM", material: "SCLHS0230 - CARTE LUMINA...",
                        materialDescription: "SCLHS0230 - CARTE LUMINA HARD SIZED...", packingType: "sheet-bundles",
                        innerDiameter: "", outerDiameter: "", width: "58.5", length: "63.5"
                    }
                },
                {
                    name: "Full Reel Order",
                    bundleKey: "full-reel",
                    customerName: "43-ACME TRADERS",
                    lastUpdated: "20-Oct-2026",
                    form: {
                        customer: "43-ACME TRADERS", location: "2100-BCM", material: "RBCXB0300",
                        materialDescription: "Full reel material", packingType: "typed-text",
                        innerDiameter: "130", outerDiameter: "130", width: "58.5", length: "63.5"
                    }
                },
                {
                    name: "Bulk Sheet Order",
                    bundleKey: "bulk-sheet-1",
                    customerName: "42-CH JAVA & COMPANY",
                    lastUpdated: "20-Oct-2026",
                    form: {
                        customer: "42-CH JAVA & COMPANY", location: "2000-BCM", material: "SCLHS0230 - CARTE LUMINA...",
                        materialDescription: "SCLHS0230 - CARTE LUMINA HARD SIZED...", packingType: "sheet-bundles",
                        innerDiameter: "", outerDiameter: "", width: "58.5", length: "63.5"
                    }
                }
            ],
            inventoryCount: 3,
            inventoryTitle: "Material for sheeting (3)",
            showInventory: false,
            canSearchInventory: false,
            allInventorySelected: false,
            hasSelectedInventory: false,
            canCreateOrder: false
        };
    }

    return Controller.extend("com.itc.dealerportal.controller.OrderEnquiry", {
        onInit: function () {
            this.getView().setModel(new JSONModel(createModelData()), "oe");
            this._loadReelInnerDiameters();
        },

        _loadReelInnerDiameters: function () {
            var oDiametersModel = new JSONModel({ value: [] });
            this.getView().setModel(oDiametersModel, "reelDiameters");

            oDiametersModel.attachRequestCompleted(function (oEvent) {
                if (!oEvent.getParameter("success")) {
                    return;
                }

                var oResponse = oDiametersModel.getData();
                oDiametersModel.setData({
                    value: (oResponse.value || []).map(function (oDiameter) {
                        return {
                            code: String(oDiameter.code || ""),
                            description: String(oDiameter.description || "")
                        };
                    })
                });
            });

            oDiametersModel.attachRequestFailed(function () {
                MessageToast.show("Unable to load Reel Inner Diameter options.");
            });

            oDiametersModel.loadData("/pspd_routing/odata/v4/sales/getReelInnerDiameters", null, true, "GET");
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
            oModel.setProperty("/bundles", oModel.getProperty("/bundles"));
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
                    oModel.setProperty("/bundles", aBundles);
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
            var oDefaults = createModelData();
            oModel.setProperty("/form", oDefaults.form);
            oModel.setProperty("/showInventory", false);
            oModel.setProperty("/inventory", oDefaults.inventory);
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
            oModel.setProperty("/inventoryTitle", sTitle + " (" + oModel.getProperty("/inventoryCount") + ")");
            oModel.setProperty("/showInventory", true);
        },

        onFormChange: function () {
            this._updateSelectionState();
        },

        onSelectAllInventory: function (oEvent) {
            var bSelected = oEvent.getParameter("selected");
            (this.getView().getModel("oe").getProperty("/inventory") || []).forEach(function (oItem) {
                oItem.selected = bSelected;
            });
            this.getView().getModel("oe").setProperty("/inventory", this.getView().getModel("oe").getProperty("/inventory"));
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
