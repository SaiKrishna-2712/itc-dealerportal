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

    var MATERIAL_TYPES = ["ZHAL", "ZFER"];
    var MATERIAL_PAGE_SIZE = 50;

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
            fields: { innerDiameter: true, outerDiameter: false, width: true, length: true },
            materials: [],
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

    function getMaterialTypeFilter() {
        return new Filter({
            filters: MATERIAL_TYPES.map(function (sType) {
                return new Filter("Material_Type", FilterOperator.EQ, sType);
            }),
            and: false
        });
    }

    return Controller.extend("com.itc.dealerportal.controller.OrderEnquiry", {
        onInit: function () {
            var oViewModel = new JSONModel(createViewData());
            oViewModel.setSizeLimit(1000);
            this.getView().setModel(oViewModel, "oe");
            this.getView().setModel(new JSONModel({ value: [] }), "reelDiameters");

            this._sCustomerId = "";
            this._sPackingMaterial = "";
            this._iMaterialRequest = 0;

            var oComponent = this.getOwnerComponent();
            this._oDealerModel = oComponent.getModel("customerOdataModel");
            this._oSalesModel = oComponent.getModel("salesOdataModel");
            this._oCodeListModel = oComponent.getModel("codeListOdataModel");

            oComponent.getRouter()
                .getRoute("RouteOrderEnquiry")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            this._loadCustomers();
            this._loadPlants();
            this._loadReelInnerDiameters();
        },

        /* Customers */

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
            var aFilters = [new Filter("Customer_ID", FilterOperator.EQ, sCustomerId)];

            this._oDealerModel.read("/Customers", {
                filters: aFilters,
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

        /* Locations and diameters */

        _loadPlants: function () {
            this._oDealerModel.read("/Plants", {
                success: function (oData) {
                    var aLocations = (oData.results || []).map(function (oPlant) {
                        // Detect the code and name fields from the response
                        var aFields = Object.keys(oPlant).filter(function (sField) {
                            return sField !== "__metadata" && typeof oPlant[sField] !== "object";
                        });
                        var sNameField = aFields.find(function (sField) {
                            return /name|desc/i.test(sField);
                        });
                        var aOthers = aFields.filter(function (sField) {
                            return sField !== sNameField;
                        });
                        var sCodeField = aOthers.find(function (sField) {
                            return /code|plant|werks|id/i.test(sField);
                        }) || aOthers[0];
                        var sKey = String(oPlant[sCodeField] || "").trim();
                        var sName = String(oPlant[sNameField] || "").trim();
                        return { key: sKey, text: sName ? sKey + " - " + sName : sKey };
                    });
                    this.getView().getModel("oe").setProperty("/locations", aLocations);
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load requirement locations.");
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

        /* Material value help (dropdown below the input) */

        onMaterialSuggest: function (oEvent) {
            this._loadMaterials(oEvent.getParameter("suggestValue"));
        },

        onMaterialValueHelp: function (oEvent) {
            var oInput = oEvent.getSource();
            this._loadMaterials("", function () {
                oInput.focus();
                oInput.showItems(function () { return true; });
            });
        },

        onMaterialSelected: function (oEvent) {
            var oItem = oEvent.getParameter("selectedItem");
            if (!oItem) {
                return;
            }
            this.getView().getModel("oe").setProperty("/form/material", oItem.getText());
            this.onFormChange();
        },

        _loadMaterials: function (sQuery, fnDone) {
            var sValue = (sQuery || "").trim();
            var aFilters = [getMaterialTypeFilter()];
            if (sValue) {
                aFilters.push(new Filter({
                    filters: [
                        new Filter("Material_code", FilterOperator.Contains, sValue),
                        new Filter("Description", FilterOperator.Contains, sValue)
                    ],
                    and: false
                }));
            }
            var iRequest = ++this._iMaterialRequest;

            this._oDealerModel.read("/Materials", {
                filters: aFilters,
                urlParameters: {
                    "$top": String(MATERIAL_PAGE_SIZE)
                },
                success: function (oData) {
                    if (iRequest !== this._iMaterialRequest) {
                        return;
                    }
                    this.getView().getModel("oe").setProperty("/materials", oData.results || []);
                    if (fnDone) {
                        fnDone();
                    }
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load materials.");
                }
            });
        },

        /* Material dependent data */

        _syncPackingTypes: function () {
            var oModel = this.getView().getModel("oe");
            var sMaterial = String(oModel.getProperty("/form/material") || "").trim();
            if (sMaterial === this._sPackingMaterial) {
                return;
            }
            this._sPackingMaterial = sMaterial;
            this._applyFieldRules(sMaterial);
            oModel.setProperty("/packingTypes", []);
            oModel.setProperty("/form/packingType", "");

            if (!sMaterial) {
                oModel.setProperty("/form/materialDescription", "");
                return;
            }
            this._loadMaterialDescription(sMaterial);
            this._loadPackingTypes(sMaterial);
        },

        // S = sheet, R = reel
        _applyFieldRules: function (sMaterial) {
            var sPrefix = sMaterial.charAt(0).toUpperCase();
            var oFields = {
                innerDiameter: sPrefix !== "S",
                outerDiameter: sPrefix === "R",
                width: true,
                length: sPrefix !== "R"
            };
            var oModel = this.getView().getModel("oe");
            oModel.setProperty("/fields", oFields);
            Object.keys(oFields).forEach(function (sField) {
                if (!oFields[sField]) {
                    oModel.setProperty("/form/" + sField, "");
                }
            });
        },

        _loadMaterialDescription: function (sMaterial) {
            var oModel = this.getView().getModel("oe");
            var aFilters = [new Filter("Material_code", FilterOperator.EQ, sMaterial)];

            this._oDealerModel.read("/Materials", {
                filters: aFilters,
                success: function (oData) {
                    if (sMaterial !== this._sPackingMaterial) {
                        return;
                    }
                    var oMaterial = (oData.results || [])[0];
                    oModel.setProperty("/form/materialDescription", oMaterial ? oMaterial.Description : "");
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load the material description.");
                }
            });
        },

        _loadPackingTypes: function (sMaterial) {
            this._oCodeListModel.callFunction("/getPackingTypesByMaterialCode", {
                method: "GET",
                urlParameters: { materialCode: sMaterial },
                success: function (oData) {
                    if (sMaterial !== this._sPackingMaterial) {
                        return;
                    }
                    // Confirm code/description against the real response
                    var aPackingTypes = (oData.results || []).map(function (oType) {
                        return {
                            key: String(oType.code || ""),
                            text: String(oType.description || oType.code || "")
                        };
                    });
                    this.getView().getModel("oe").setProperty("/packingTypes", aPackingTypes);
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load packing types.");
                }
            });
        },

        _text: function (sKey) {
            return this.getView().getModel("i18n").getResourceBundle().getText(sKey);
        },

        /* Page actions */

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
            // Keep the favourite's packing type while its options reload
            var sPackingType = oForm.packingType;
            this._syncPackingTypes();
            oModel.setProperty("/form/packingType", sPackingType);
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
            this._syncPackingTypes();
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
            this._syncPackingTypes();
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