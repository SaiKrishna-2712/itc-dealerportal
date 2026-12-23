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
    "sap/m/MessageBox",
    "sap/m/MessageStrip",
    "sap/m/ResponsivePopover",
    "sap/m/Toolbar",
    "sap/m/SearchField",
    "sap/m/List",
    "sap/m/StandardListItem",
    "sap/ui/Device",
    "sap/ui/core/BusyIndicator",
    "sap/ui/core/format/DateFormat"
], function (Controller, JSONModel, Filter, FilterOperator, MessageToast, Dialog, Input, Label, Button, MessageBox,
    MessageStrip, ResponsivePopover, Toolbar, SearchField, List, StandardListItem, Device, BusyIndicator, DateFormat) {
    "use strict";

    var MATERIAL_TYPES = ["ZHAL", "ZFER"];
    var MODULE_NAME = "OrderEnquiry";

    function createForm() {
        return {
            bundle: "",
            customer: "",
            location: "",
            material: "",
            materialType: "",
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

            this._sPackingMaterial = "";

            var oComponent = this.getOwnerComponent();
            this._oDealerModel = oComponent.getModel("customerOdataModel");
            this._oSalesModel = oComponent.getModel("salesOdataModel");
            this._oCodeListModel = oComponent.getModel("codeListOdataModel");
            this._oFavouritesModel = oComponent.getModel("favouritesOdataModel");

            oComponent.getRouter()
                .getRoute("RouteOrderEnquiry")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            this._loadCustomers();
            this._loadLocation();
            this._loadReelInnerDiameters();
            this._loadFavourites();
        },

        /* Favourites */

        _loadFavourites: function () {
            var oDateFormat = DateFormat.getDateInstance({ style: "medium" });

            this._oFavouritesModel.read("/Favourites", {
                filters: [new Filter("moduleName", FilterOperator.EQ, MODULE_NAME)],
                success: function (oData) {
                    var aFavorites = (oData.results || []).map(function (oRow) {
                        // Entity path, e.g. /Favourites(guid'...'), used for update and delete
                        var sPath = "/" + this._oFavouritesModel.getKey(oRow);
                        return {
                            bundleKey: sPath,
                            name: oRow.favouriteName,
                            customerName: oRow.customerName,
                            lastUpdated: oRow.modifiedAt ? oDateFormat.format(new Date(oRow.modifiedAt)) : "",
                            form: {
                                customer: String(oRow.customerId || ""),
                                material: oRow.materialNumber || "",
                                packingType: oRow.packingType || "",
                                width: String(Number(oRow.width) || ""),
                                length: String(Number(oRow.length) || ""),
                                orderQuantity: Number(oRow.orderQuantity) || 1
                            }
                        };
                    }.bind(this));

                    var oModel = this.getView().getModel("oe");
                    oModel.setProperty("/favorites", aFavorites);
                    oModel.setProperty("/bundles", aFavorites.map(function (oFavorite) {
                        return { key: oFavorite.bundleKey, text: oFavorite.name, icon: "sap-icon://favorite" };
                    }));

                    // Re-apply the selection so the ComboBox shows the latest name
                    var sSelected = oModel.getProperty("/form/bundle");
                    if (sSelected) {
                        this._setSelectedBundle("");
                        if (aFavorites.some(function (oFavorite) { return oFavorite.bundleKey === sSelected; })) {
                            this._setSelectedBundle(sSelected);
                        }
                    }
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load favourites.");
                }
            });
        },

        _setSelectedBundle: function (sKey) {
            var oModel = this.getView().getModel("oe");
            oModel.setProperty("/form/bundle", sKey);
            oModel.setProperty("/selectedBundleIcon", sKey ? "sap-icon://favorite" : "sap-icon://unfavorite");
            oModel.setProperty("/selectedBundleColor", sKey ? "#e3b341" : "#6a6d70");
        },

        onSaveFavourite: function () {
            var oForm = this.getView().getModel("oe").getProperty("/form");
            if (!oForm.customer || !oForm.material || !oForm.packingType) {
                MessageToast.show("Select customer, material and packing type first.");
                return;
            }

            if (!this._oFavouriteSaveDialog) {
                this._oFavouriteSaveInput = new Input({
                    maxLength: 60,
                    liveChange: function () { this._oFavouriteSaveInput.setValueState("None"); }.bind(this),
                    submit: this.onConfirmSaveFavourite.bind(this)
                });
                this._oFavouriteSaveDialog = new Dialog({
                    title: this._text("saveAsFavourite"),
                    contentWidth: "28rem",
                    stretchOnPhone: true,
                    content: [
                        new Label({ text: this._text("favouriteNameLabel"), required: true, labelFor: this._oFavouriteSaveInput }),
                        this._oFavouriteSaveInput,
                        new MessageStrip({
                            text: this._text("favouriteFieldsInfo"),
                            enableFormattedText: true,
                            showIcon: true,
                            type: "Information"
                        }).addStyleClass("sapUiSmallMarginTop")
                    ],
                    beginButton: new Button({
                        text: this._text("save"),
                        type: "Emphasized",
                        press: this.onConfirmSaveFavourite.bind(this)
                    }),
                    endButton: new Button({
                        text: this._text("cancel"),
                        press: function () { this._oFavouriteSaveDialog.close(); }.bind(this)
                    })
                }).addStyleClass("sapUiContentPadding");
                this.getView().addDependent(this._oFavouriteSaveDialog);
            }

            this._oFavouriteSaveInput.setValue("");
            this._oFavouriteSaveInput.setValueState("None");
            this._oFavouriteSaveDialog.open();
        },

        onConfirmSaveFavourite: function () {
            var oDialog = this._oFavouriteSaveDialog;
            var sName = this._oFavouriteSaveInput.getValue().trim();
            if (!sName) {
                this._oFavouriteSaveInput.setValueState("Error");
                return;
            }
            if (oDialog.getBusy()) {
                return;
            }

            var oModel = this.getView().getModel("oe");
            var oForm = oModel.getProperty("/form");
            var oCustomer = oModel.getProperty("/customers").find(function (oItem) {
                return oItem.key === oForm.customer;
            });
            var oPayload = {
                moduleName: MODULE_NAME,
                favouriteName: sName,
                customerId: oForm.customer,
                customerName: oCustomer ? oCustomer.name : "",
                materialNumber: oForm.material,
                packingType: oForm.packingType,
                width: Number(oForm.width) || 0,
                length: Number(oForm.length) || 0,
                orderQuantity: Number(oForm.orderQuantity) || 1,
                fullTruck: false // no Full Truck field on this page yet
            };

            oDialog.setBusy(true);
            this._oFavouritesModel.create("/Favourites", oPayload, {
                success: function (oCreated) {
                    oDialog.setBusy(false);
                    oDialog.close();
                    this._setSelectedBundle("/" + this._oFavouritesModel.getKey(oCreated));
                    this._loadFavourites();
                    MessageToast.show(this._text("favouriteSaved"));
                }.bind(this),
                error: function () {
                    oDialog.setBusy(false);
                    MessageToast.show("Unable to save the favourite.");
                }
            });
        },

        onBundleChange: function (oEvent) {
            var oItem = oEvent.getParameter("selectedItem");
            var oModel = this.getView().getModel("oe");
            var oFavorite = oItem && oModel.getProperty("/favorites").find(function (oFav) {
                return oFav.bundleKey === oItem.getKey();
            });
            if (oFavorite) {
                this._applyFavourite(oFavorite);
            } else {
                this._setSelectedBundle("");
            }
        },

        onManageFavourites: function () {
            this._loadFavourites();
            this.byId("manageFavouritesDialog").open();
        },

        onCloseFavourites: function () {
            this.byId("manageFavouritesDialog").close();
        },

        onFavouriteSelect: function (oEvent) {
            this._applyFavourite(oEvent.getSource().getBindingContext("oe").getObject());
            this.onCloseFavourites();
        },

        _applyFavourite: function (oFavorite) {
            var oModel = this.getView().getModel("oe");
            var oCurrentForm = oModel.getProperty("/form");
            var oForm = Object.assign({}, oCurrentForm, oFavorite.form);
            var bCustomerAllowed = oModel.getProperty("/customers").some(function (oCustomer) {
                return oCustomer.key === oForm.customer;
            });
            if (!bCustomerAllowed) {
                oForm.customer = oCurrentForm.customer;
            }
            oModel.setProperty("/form", oForm);
            oModel.setProperty("/showInventory", false);
            oModel.setProperty("/inventory", []);
            this._setSelectedBundle(oFavorite.bundleKey);

            // Keep the favourite's packing type while its options reload
            var sPackingType = oForm.packingType;
            this._syncPackingTypes();
            oModel.setProperty("/form/packingType", sPackingType);
            this._updateSelectionState();
        },

        onEditFavourite: function (oEvent) {
            var oFavorite = oEvent.getSource().getBindingContext("oe").getObject();
            this._sEditingFavouritePath = oFavorite.bundleKey;

            if (!this._oFavouriteEditDialog) {
                this._oFavouriteEditInput = new Input({ maxLength: 60 });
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
                }).addStyleClass("sapUiContentPadding");
                this.getView().addDependent(this._oFavouriteEditDialog);
            }
            this._oFavouriteEditInput.setValue(oFavorite.name);
            this._oFavouriteEditInput.setValueState("None");
            this._oFavouriteEditDialog.open();
        },

        onSaveFavouriteName: function () {
            var oDialog = this._oFavouriteEditDialog;
            var sName = this._oFavouriteEditInput.getValue().trim();
            if (!sName) {
                this._oFavouriteEditInput.setValueState("Error");
                return;
            }

            oDialog.setBusy(true);
            this._oFavouritesModel.update(this._sEditingFavouritePath, { favouriteName: sName }, {
                success: function () {
                    oDialog.setBusy(false);
                    oDialog.close();
                    this._loadFavourites();
                }.bind(this),
                error: function () {
                    oDialog.setBusy(false);
                    MessageToast.show("Unable to update the favourite.");
                }
            });
        },

        onDeleteFavourite: function (oEvent) {
            var sPath = oEvent.getSource().getBindingContext("oe").getObject().bundleKey;
            MessageBox.confirm(this._text("deleteFavouriteConfirm"), {
                actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
                emphasizedAction: MessageBox.Action.DELETE,
                onClose: function (sAction) {
                    if (sAction !== MessageBox.Action.DELETE) {
                        return;
                    }
                    this._oFavouritesModel.remove(sPath, {
                        success: function () {
                            if (this.getView().getModel("oe").getProperty("/form/bundle") === sPath) {
                                this._setSelectedBundle("");
                            }
                            this._loadFavourites();
                        }.bind(this),
                        error: function () {
                            MessageToast.show("Unable to delete the favourite.");
                        }
                    });
                }.bind(this)
            });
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
                        var sName = oCustomer.Customer_Name || "";
                        return { key: sId, name: sName, text: sId + " - " + sName };
                    });
                    var oModel = this.getView().getModel("oe");
                    oModel.setProperty("/customers", aCustomers);
                    this._updateSelectionState();
                }.bind(this),
                error: function () {
                    MessageToast.show("Unable to load customers.");
                }
            });
        },

        /* Locations and diameters */

        _loadLocation: function () {
            this._oCodeListModel.read("/Location", {
                success: function (oData) {
                    var aLocations = (oData.results || []).map(function (oLocation) {
                        var sCode = String(oLocation.code || "");
                        // description already includes the code, e.g. "2000 - BCM"
                        return { key: sCode, text: oLocation.description || sCode };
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

        /* Material value help */

        onMaterialValueHelp: function (oEvent) {
            var oInput = oEvent.getSource();
            var oModel = this._oDealerModel;
            var oViewModel = this.getView().getModel("oe");
            var iTimer;
            var oPopover;

            var oList = new List({
                mode: "SingleSelectMaster",
                includeItemInSelection: true,
                rememberSelections: true,
                growing: true,
                growingThreshold: 15,
                growingScrollToLoad: true,
                noDataText: "No materials found",
                selectionChange: function (oSelectEvent) {
                    var oContext = oSelectEvent.getParameter("listItem").getBindingContext();
                    this._sMaterialPath = oContext.getPath();
                    oViewModel.setProperty("/form/material", oContext.getProperty("Material_code"));
                    this.onFormChange();
                    console.log("Selected material", oContext.getObject());
                    oViewModel.setProperty("/form/materialType", oSelectEvent.getParameter("listItem").getInfo());
                    oPopover.close();
                }.bind(this)
            });
            oList.setModel(oModel);
            if (this._sMaterialPath &&
                oModel.getProperty(this._sMaterialPath + "/Material_code") === oViewModel.getProperty("/form/material")) {
                oList.setSelectedContextPaths([this._sMaterialPath]);
            }
            oList.bindItems({
                path: "/Materials",
                filters: [getMaterialTypeFilter()],
                parameters: { countMode: "Inline" },
                template: new StandardListItem({ title: "{Material_code}", description: "{Description}", info: "{Material_Type}" })
            });

            var fnSearch = function (sValue) {
                var sQuery = sValue.trim();
                var aFilters = [getMaterialTypeFilter()];
                clearTimeout(iTimer);
                if (sQuery) {
                    var sUpper = sQuery.toUpperCase();
                    var aSearch = [
                        new Filter("Material_code", FilterOperator.Contains, sUpper),
                        new Filter("Material_Type", FilterOperator.Contains, sUpper),
                        new Filter("Description", FilterOperator.Contains, sQuery)
                    ];
                    if (sUpper !== sQuery) {
                        aSearch.push(new Filter("Description", FilterOperator.Contains, sUpper));
                    }
                    aFilters.push(new Filter({ filters: aSearch, and: false }));
                }
                oList.getBinding("items").filter(aFilters, "Application");
            };

            var oSearch = new SearchField({
                width: "100%",
                placeholder: "Search by material code or type",
                liveChange: function (oSearchEvent) {
                    var sValue = oSearchEvent.getParameter("newValue");
                    clearTimeout(iTimer);
                    iTimer = setTimeout(function () { fnSearch(sValue); }, 500);
                },
                search: function (oSearchEvent) {
                    fnSearch(oSearchEvent.getSource().getValue());
                }
            });

            oPopover = new ResponsivePopover({
                showHeader: false,
                placement: "VerticalPreferredBottom",
                contentWidth: Math.max(oInput.getDomRef().offsetWidth, 320) + "px",
                contentHeight: "22rem",
                verticalScrolling: true,
                subHeader: new Toolbar({ content: [oSearch] }),
                content: [oList],
                afterClose: function () {
                    clearTimeout(iTimer);
                    oPopover.destroy();
                }
            });
            if (Device.system.phone) {
                oPopover.setEndButton(new Button({
                    text: "Close",
                    press: function () { oPopover.close(); }
                }));
            }
            this.getView().addDependent(oPopover);
            oPopover.openBy(oInput);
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
                oModel.setProperty("/form/materialType", "");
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
            this._oDealerModel.read("/Materials", {
                filters: [new Filter("Material_code", FilterOperator.EQ, sMaterial)],
                success: function (oData) {
                    if (sMaterial !== this._sPackingMaterial) {
                        return;
                    }
                    var oMaterial = (oData.results || [])[0];
                    oModel.setProperty("/form/materialDescription", oMaterial ? oMaterial.Description : "");
                    if (oMaterial && oMaterial.Material_Type) {
                        oModel.setProperty("/form/materialType", oMaterial.Material_Type);
                    }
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

        onResetForm: function () {
            var oModel = this.getView().getModel("oe");
            oModel.setProperty("/form", createForm());
            this._setSelectedBundle("");
            oModel.setProperty("/inventory", []);
            oModel.setProperty("/showInventory", false);
            this._syncPackingTypes();
            this._updateSelectionState();
        },

        onShowFinishedInventory: function () {
            this.getView().getModel("oe").setProperty("/inventory", []);
            this._updateSelectionState();
            this._showInventory(this._text("finishedInventory"));
        },

        onShowSheetingMaterials: function () {
            var oViewModel = this.getView().getModel("oe");
            var oForm = oViewModel.getProperty("/form");
            var aFilters = [
                ["Material", oForm.material],
                ["Plant", oForm.location],
                ["PACK_TYPE", oForm.packingType],
                ["INN_DIA", oForm.innerDiameter],
                ["OUT_DIA", oForm.outerDiameter]
            ].filter(function (aPair) {
                return aPair[1];
            }).map(function (aPair) {
                return new Filter(aPair[0], FilterOperator.EQ, String(aPair[1]));
            });

            BusyIndicator.show(0);
            this._oDealerModel.read("/Material_sheet_invSet", {
                filters: aFilters,
                success: function (oData) {
                    BusyIndicator.hide();
                    oViewModel.setProperty("/inventory", (oData.results || []).map(function (oRow) {
                        return {
                            selected: false,
                            material: oRow.Material,
                            length: oRow.LENGTH,
                            innerDiameter: oRow.INN_DIA,
                            outerDiameter: oRow.OUT_DIA,
                            batchQuantity: oRow.ORD_QTY,
                            packingType: oRow.PACK_TYPE
                        };
                    }));
                    this._updateSelectionState();
                    this._showInventory(this._text("materialForSheetingTitle"));
                }.bind(this),
                error: function () {
                    BusyIndicator.hide();
                    MessageToast.show("Unable to load materials for sheeting.");
                }
            });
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