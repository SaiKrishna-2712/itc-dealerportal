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

    function createLine(iNumber) {
        return {
            itemNumber: String(iNumber).padStart(2, "0"),
            materialNumber: "",
            materialDescription: "",
            orderQuantity: "",
            uom: "KG",
            billingLocation: "",
            requiredDeliveryDate: "",
            deliveryAddress: "",
            endUse: "",
            packingType: "",
            conversionPacking: "",
            selected: false
        };
    }

    function createData() {
        return {
            bundles: [
                { key: "standard", text: "Standard Sheet Bundle", icon: "sap-icon://favorite" },
                { key: "full-reel", text: "Full Reel Order", icon: "sap-icon://unfavorite" },
                { key: "bulk-sheet", text: "Bulk Sheet Order", icon: "sap-icon://unfavorite" }
            ],

            selectedBundleIcon: "sap-icon://favorite",
            selectedBundleColor: "#e3b341",

            favorites: [
                {
                    name: "Standard Sheet Bundle",
                    bundleKey: "standard",
                    customerName: "42-CH JAVA & COMPANY",
                    lastUpdated: "03-Dec-2026",
                    form: {
                        bundle: "standard",
                        customer: "42-CH JAVA & COMPANY",
                        orderType: "ZPRI",
                        endUseSegment: "QSR",
                        convertingPartner: "",
                        orderMethod: "Direct",
                        loadingPattern: "",
                        consignee: "",
                        poNumber: "",
                        poDate: "2026-10-28",
                        fullTruck: "No",
                        vehiclePreference: "Any Vehicle"
                    }
                },
                {
                    name: "Full Reel Order",
                    bundleKey: "full-reel",
                    customerName: "43-ACME TRADERS",
                    lastUpdated: "03-Dec-2026",
                    form: {
                        bundle: "full-reel",
                        customer: "43-ACME TRADERS",
                        orderType: "ZPRI",
                        endUseSegment: "QSR",
                        convertingPartner: "",
                        orderMethod: "Direct",
                        loadingPattern: "",
                        consignee: "",
                        poNumber: "",
                        poDate: "2026-10-28",
                        fullTruck: "No",
                        vehiclePreference: "Any Vehicle"
                    }
                },
                {
                    name: "Bulk Sheet Order",
                    bundleKey: "bulk-sheet",
                    customerName: "42-CH JAVA & COMPANY",
                    lastUpdated: "03-Dec-2026",
                    form: {
                        bundle: "bulk-sheet",
                        customer: "42-CH JAVA & COMPANY",
                        orderType: "ZPRI",
                        endUseSegment: "QSR",
                        convertingPartner: "",
                        orderMethod: "Direct",
                        loadingPattern: "",
                        consignee: "",
                        poNumber: "",
                        poDate: "2026-10-28",
                        fullTruck: "No",
                        vehiclePreference: "Any Vehicle"
                    }
                }
            ],

            customers: [
                { key: "42-CH JAVA & COMPANY", text: "42-CH JAVA & COMPANY" },
                { key: "43-ACME TRADERS", text: "43-ACME TRADERS" }
            ],

            orderTypes: [
                { key: "ZPRI", text: "ZPRI" }
            ],

            orderMethods: [
                { key: "Direct", text: "Direct" },
                { key: "Stock", text: "Stock" }
            ],

            loadingPatterns: [
                { key: "Top Load", text: "Top Load" },
                { key: "Side Load", text: "Side Load" }
            ],

            yesNoOptions: [
                { key: "Yes", text: "Yes" },
                { key: "No", text: "No" }
            ],

            vehiclePreferences: [
                { key: "Any Vehicle", text: "Any Vehicle" },
                { key: "Truck", text: "Truck" }
            ],

            billingLocations: [
                { key: "2000", text: "2000" },
                { key: "2000-BCM", text: "2000 - BCM" }
            ],

            packingTypes: [
                { key: "Sheet in Bundles", text: "Sheet in Bundles" },
                { key: "Typed text", text: "Typed text" }
            ],

            conversionPackingOptions: [
                { key: "Standard", text: "Standard" },
                { key: "Custom", text: "Custom" }
            ],

            form: {
                bundle: "standard",
                customer: "42-CH JAVA & COMPANY",
                orderType: "ZPRI",
                endUseSegment: "QSR",
                convertingPartner: "",
                orderMethod: "Direct",
                loadingPattern: "",
                consignee: "",
                poNumber: "",
                poDate: "2026-10-28",
                fullTruck: "No",
                vehiclePreference: "Any Vehicle"
            },

            lines: [createLine(10)],
            showOrderLines: false,
            hasSelectedLine: false,
            allLinesSelected: false,
            canCreateOrder: false
        };
    }

    return Controller.extend("com.itc.dealerportal.controller.CreateSalesOrder", {

        onInit: function () {
            this.getView().setModel(new JSONModel(createData()), "salesOrder");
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
            var oModel = this.getView().getModel("salesOrder");

            oModel.setProperty("/selectedBundleIcon", sIcon);
            oModel.setProperty("/selectedBundleColor", sIcon === "sap-icon://favorite" ? "#e3b341" : "#6a6d70");

            this._updateState();
        },

        onManageFavourites: function () {
            this.byId("manageSalesOrderFavouritesDialog").open();
        },

        onSaveFavourite: function () {
            if (!this._oFavouriteNameInput) {
                this._oFavouriteNameInput = new Input({ maxLength: 60 });

                this._oFavouriteSaveDialog = new Dialog({
                    title: this._text("saveAsFavourite"),
                    contentWidth: "24rem",
                    stretchOnPhone: true,
                    content: [
                        new Label({
                            text: this._text("favouriteNameLabel"),
                            labelFor: this._oFavouriteNameInput
                        }),
                        this._oFavouriteNameInput
                    ],
                    beginButton: new Button({
                        text: this._text("save"),
                        type: "Emphasized",
                        press: this._saveFavourite.bind(this)
                    }),
                    endButton: new Button({
                        text: this._text("cancel"),
                        press: function () {
                            this._oFavouriteSaveDialog.close();
                        }.bind(this)
                    })
                });

                this.getView().addDependent(this._oFavouriteSaveDialog);
            }

            var oModel = this.getView().getModel("salesOrder");
            var oBundle = (oModel.getProperty("/bundles") || []).find(function (oItem) {
                return oItem.key === oModel.getProperty("/form/bundle");
            });

            this._oFavouriteNameInput.setValue(oBundle ? oBundle.text : "");
            this._oFavouriteNameInput.setValueState("None");
            this._oFavouriteSaveDialog.open();
        },

        _saveFavourite: function () {
            var sName = this._oFavouriteNameInput.getValue().trim();

            if (!sName) {
                this._oFavouriteNameInput.setValueState("Error");
                return;
            }

            var oModel = this.getView().getModel("salesOrder");
            var oForm = Object.assign({}, oModel.getProperty("/form"));
            var sBundleKey = oForm.bundle;
            var aBundles = oModel.getProperty("/bundles") || [];

            var oBundle = aBundles.find(function (oItem) {
                return oItem.key === sBundleKey;
            });

            var aFavorites = (oModel.getProperty("/favorites") || []).slice();

            var oFavorite = aFavorites.find(function (oItem) {
                return oItem.bundleKey === sBundleKey;
            });

            var sDate = new Date().toLocaleDateString("en-GB", {
                day: "2-digit",
                month: "short",
                year: "numeric"
            });

            if (oFavorite) {
                Object.assign(oFavorite, {
                    name: sName,
                    customerName: oForm.customer,
                    lastUpdated: sDate,
                    form: oForm
                });
            } else {
                aFavorites.push({
                    name: sName,
                    bundleKey: sBundleKey,
                    customerName: oForm.customer,
                    lastUpdated: sDate,
                    form: oForm
                });
            }

            if (oBundle) {
                oBundle.text = sName;
                oBundle.icon = "sap-icon://favorite";

                oModel.setProperty("/bundles", aBundles);
                oModel.setProperty("/selectedBundleIcon", "sap-icon://favorite");
                oModel.setProperty("/selectedBundleColor", "#e3b341");
            }

            oModel.setProperty("/favorites", aFavorites);
            this._oFavouriteSaveDialog.close();

            MessageToast.show(this._text("favouriteSaved"));
        },

        onCloseFavourites: function () {
            this.byId("manageSalesOrderFavouritesDialog").close();
        },

        onFavouriteSelect: function (oEvent) {
            var oFavorite = oEvent.getSource().getBindingContext("salesOrder").getObject();
            var oModel = this.getView().getModel("salesOrder");
            var oForm = Object.assign({}, oModel.getProperty("/form"), oFavorite.form);

            oModel.setProperty("/form", oForm);

            var oBundle = (oModel.getProperty("/bundles") || []).find(function (oItem) {
                return oItem.key === oFavorite.bundleKey;
            });

            oModel.setProperty("/selectedBundleIcon", oBundle ? oBundle.icon : "sap-icon://favorite");
            oModel.setProperty("/selectedBundleColor", !oBundle || oBundle.icon === "sap-icon://favorite" ? "#e3b341" : "#6a6d70");

            this._updateState();
            this.onCloseFavourites();
        },

        onEditFavourite: function (oEvent) {
            var oContext = oEvent.getSource().getBindingContext("salesOrder");
            this._sEditingFavouritePath = oContext.getPath();

            var oFavorite = oContext.getObject();

            if (!this._oFavouriteEditInput) {
                this._oFavouriteEditInput = new Input({ maxLength: 60 });

                this._oFavouriteEditDialog = new Dialog({
                    title: this._text("editFavouriteTitle"),
                    contentWidth: "24rem",
                    stretchOnPhone: true,
                    content: [
                        new Label({
                            text: this._text("favouriteNameLabel"),
                            labelFor: this._oFavouriteEditInput
                        }),
                        this._oFavouriteEditInput
                    ],
                    beginButton: new Button({
                        text: this._text("save"),
                        type: "Emphasized",
                        press: this._saveFavouriteName.bind(this)
                    }),
                    endButton: new Button({
                        text: this._text("cancel"),
                        press: function () {
                            this._oFavouriteEditDialog.close();
                        }.bind(this)
                    })
                });

                this.getView().addDependent(this._oFavouriteEditDialog);
            }

            this._oFavouriteEditInput.setValue(oFavorite.name);
            this._oFavouriteEditDialog.open();
        },

        _saveFavouriteName: function () {
            var sName = this._oFavouriteEditInput.getValue().trim();

            if (!sName) {
                this._oFavouriteEditInput.setValueState("Error");
                return;
            }

            var oModel = this.getView().getModel("salesOrder");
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
            var sPath = oEvent.getSource().getBindingContext("salesOrder").getPath();
            var oModel = this.getView().getModel("salesOrder");
            var oFavorite = oModel.getProperty(sPath);

            MessageBox.confirm(this._text("deleteFavouriteConfirm"), {
                actions: [
                    MessageBox.Action.DELETE,
                    MessageBox.Action.CANCEL
                ],
                emphasizedAction: MessageBox.Action.DELETE,
                onClose: function (sAction) {
                    if (sAction !== MessageBox.Action.DELETE) {
                        return;
                    }

                    var aFavorites = (oModel.getProperty("/favorites") || []).slice();
                    aFavorites.splice(Number(sPath.split("/").pop()), 1);
                    oModel.setProperty("/favorites", aFavorites);

                    var bStillFavorite = aFavorites.some(function (oItem) {
                        return oItem.bundleKey === oFavorite.bundleKey;
                    });

                    var aBundles = oModel.getProperty("/bundles") || [];

                    aBundles.forEach(function (oBundle) {
                        if (oBundle.key === oFavorite.bundleKey && !bStillFavorite) {
                            oBundle.icon = "sap-icon://unfavorite";
                        }
                    });

                    oModel.setProperty("/bundles", aBundles);

                    if (!bStillFavorite && oModel.getProperty("/form/bundle") === oFavorite.bundleKey) {
                        oModel.setProperty("/selectedBundleIcon", "sap-icon://unfavorite");
                        oModel.setProperty("/selectedBundleColor", "#6a6d70");
                    }
                }
            });
        },

        onValueHelp: function () {
            MessageToast.show(this._text("materialValueHelp"));
        },

        onFormChange: function () {
            this._updateState();
        },

        onLineChange: function () {
            this._updateState();
        },

        _updateState: function () {
            var oModel = this.getView().getModel("salesOrder");
            var oForm = oModel.getProperty("/form");

            var aRequiredFormFields = [
                "customer",
                "orderType",
                "endUseSegment",
                "convertingPartner",
                "orderMethod",
                "loadingPattern",
                "consignee",
                "poNumber",
                "poDate",
                "fullTruck",
                "vehiclePreference"
            ];

            var bFormComplete = aRequiredFormFields.every(function (sField) {
                return Boolean(oForm[sField]);
            });

            var aLines = oModel.getProperty("/lines") || [];

            var bLinesComplete = aLines.length > 0 && aLines.every(function (oLine) {
                return Boolean(
                    oLine.materialNumber &&
                    oLine.orderQuantity &&
                    Number(oLine.orderQuantity) > 0 &&
                    oLine.billingLocation &&
                    oLine.requiredDeliveryDate &&
                    oLine.deliveryAddress &&
                    oLine.packingType
                );
            });

            var bHasSelected = aLines.some(function (oLine) {
                return oLine.selected;
            });

            oModel.setProperty("/hasSelectedLine", bHasSelected);
            oModel.setProperty("/allLinesSelected", aLines.length > 0 && aLines.every(function (oLine) {
                return oLine.selected;
            }));
            oModel.setProperty("/isEntryComplete", bFormComplete);
            oModel.setProperty("/canCreateOrder", bFormComplete && bLinesComplete);
        },

        onSelectAllLines: function (oEvent) {
            var bSelected = oEvent.getParameter("selected");
            var oModel = this.getView().getModel("salesOrder");
            var aLines = oModel.getProperty("/lines") || [];

            aLines.forEach(function (oLine) {
                oLine.selected = bSelected;
            });

            oModel.setProperty("/lines", aLines);
            this._updateState();
        },

        onLineSelectionChange: function () {
            this._updateState();
        },

        onAddRow: function () {
            var oModel = this.getView().getModel("salesOrder");
            var aLines = oModel.getProperty("/lines") || [];

            aLines.push(createLine((aLines.length + 1) * 10));

            oModel.setProperty("/lines", aLines);
            this._updateState();
        },

        onDeleteLines: function () {
            var oModel = this.getView().getModel("salesOrder");
            var aLines = (oModel.getProperty("/lines") || []).filter(function (oLine) {
                return !oLine.selected;
            });

            if (!aLines.length) {
                aLines = [createLine(10)];
            }

            aLines.forEach(function (oLine, iIndex) {
                oLine.itemNumber = String((iIndex + 1) * 10).padStart(2, "0");
            });

            oModel.setProperty("/lines", aLines);
            this._updateState();
        },

        onCopyLines: function () {
            var oModel = this.getView().getModel("salesOrder");
            var aLines = oModel.getProperty("/lines") || [];
            var aSelected = aLines.filter(function (oLine) {
                return oLine.selected;
            });

            if (!aSelected.length) {
                return;
            }

            aSelected.forEach(function (oLine) {
                var oCopy = Object.assign({}, oLine, { selected: false });
                oCopy.itemNumber = String((aLines.length + 1) * 10).padStart(2, "0");
                aLines.push(oCopy);
            });

            oModel.setProperty("/lines", aLines);
            this._updateState();
        },

        onDownloadTemplate: function () {
            MessageToast.show(this._text("salesOrderTemplateDownload"));
        },

        onUpload: function () {
            MessageToast.show(this._text("salesOrderUpload"));
        },

        onReset: function () {
            var oModel = this.getView().getModel("salesOrder");
            var oDefaults = createData();

            oModel.setProperty("/form", oDefaults.form);
            oModel.setProperty("/lines", oDefaults.lines);
            oModel.setProperty("/showOrderLines", false);

            this._updateState();
        },

        onProceed: function () {
            this._updateState();

            var oModel = this.getView().getModel("salesOrder");
            oModel.setProperty("/showOrderLines", true);

            if (!oModel.getProperty("/isEntryComplete")) {
                MessageToast.show(this._text("selectOrderFields"));
            }
        },

        onCreateOrder: function () {
            MessageToast.show(this._text("salesOrderReady"));
            this.onBack();
        }
    });
});