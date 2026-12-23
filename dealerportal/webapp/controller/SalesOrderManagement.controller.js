sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Sorter",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/m/ViewSettingsDialog",
    "sap/m/ViewSettingsItem"
], function (Controller, JSONModel, Sorter, Filter, FilterOperator, MessageToast, ViewSettingsDialog, ViewSettingsItem) {
    "use strict";

    var PAGE_SIZE = 15;

    return Controller.extend("com.itc.dealerportal.controller.SalesOrderManagement", {
        onInit: function () {
            var oOrdersModel = new JSONModel({});
            var oUiModel = new JSONModel(this._getDefaultUi());
            oOrdersModel.setSizeLimit(5000);
            oUiModel.setSizeLimit(5000);

            this.getView().setModel(oOrdersModel, "orders");
            this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
            this.getView().setModel(oUiModel, "ui");
            this._aAllOrders = [];
            this._sLoggedInCustomer = "";
            this._iOrderRequest = 0;

            this.getOwnerComponent().getRouter()
                .getRoute("RouteSalesOrderManagement")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _getDefaultFilters: function () {
            return {
                customer: "",
                consignee: "",
                orderFromDate: "",
                orderToDate: "",
                plant: ""
            };
        },

        _getDefaultUi: function () {
            return {
                searchText: "",
                totalOrderCount: 0,
                filteredCount: 0,
                visibleCount: 0,
                displayCount: PAGE_SIZE,
                visibleOrders: [],
                filteredOrders: [],
                hasMore: false,
                allSelected: false
            };
        },

        _onRouteMatched: function () {
            this.getView().getModel("filter").setData(this._getDefaultFilters());
            this.getView().getModel("ui").setData(this._getDefaultUi());
            this._aAllOrders = [];
            this._loadInitialData();
        },

        /* ---------- OData helpers ---------- */

        _getODataModel: function () {
            return this.getOwnerComponent().getModel("customerOdataModel");
        },

        _read: function (sPath, aFilters) {
            return new Promise(function (resolve, reject) {
                this._getODataModel().read(sPath, {
                    filters: aFilters || [],
                    success: function (oData) {
                        resolve(oData.results || []);
                    },
                    error: reject
                });
            }.bind(this));
        },

        _getLoggedInCustomerId: function () {
            return new Promise(function (resolve, reject) {
                this._getODataModel().callFunction("/getLoggedInUserCustomerId", {
                    method: "GET",
                    success: function (oData) {
                        var oResult = oData.getLoggedInUserCustomerId || oData;
                        var sId = String(oResult.customerId || "").trim();
                        if (sId) {
                            resolve(sId);
                        } else {
                            reject(new Error("No customer ID for logged-in user"));
                        }
                    },
                    error: reject
                });
            }.bind(this));
        },

        /* ---------- Loading ---------- */

        _loadInitialData: function () {
            var oView = this.getView();
            oView.setBusy(true);

            this._getODataModel().metadataLoaded()
                .then(this._getLoggedInCustomerId.bind(this))
                .then(function (sCustomerId) {
                    this._sLoggedInCustomer = sCustomerId;

                    // Reads fired in the same tick go out in one $batch
                    return Promise.all([
                        this._read("/Customers", [new Filter("Customer_ID", FilterOperator.EQ, sCustomerId)]),
                        this._read("/ConsigneeSet", [new Filter("App", FilterOperator.EQ, "S_create")]),
                        this._read("/Plants")
                    ]);
                }.bind(this))
                .then(function (aResults) {
                    var oOrdersModel = oView.getModel("orders");
                    oOrdersModel.setProperty("/customers", this._toItems(aResults[0],
                        ["Customer_ID"], ["Customer_Name"]));
                    oOrdersModel.setProperty("/consignees", this._toItems(aResults[1],
                        ["Consignee", "Consignee_ID", "Consignee_Code"], ["Consignee_name", "Consignee_Name", "Name"]));
                    oOrdersModel.setProperty("/plants", this._toItems(aResults[2],
                        ["Plant", "Plant_ID", "Plant_Code"], ["Plant_Name", "Plant_name", "Name"]));

                    oView.getModel("filter").setProperty("/customer", this._sLoggedInCustomer);
                    return this._loadOrders();
                }.bind(this))
                .catch(function () {
                    MessageToast.show("Unable to load sales order data");
                })
                .finally(function () {
                    oView.setBusy(false);
                });
        },

        _toItems: function (aRows, aKeyFields, aNameFields) {
            var mSeen = {};
            var pick = function (oRow, aFields) {
                var sField = aFields.find(function (s) {
                    return oRow[s];
                });
                return sField ? String(oRow[sField]).trim() : "";
            };

            return aRows.reduce(function (aItems, oRow) {
                var sKey = pick(oRow, aKeyFields);
                if (sKey && !mSeen[sKey]) {
                    mSeen[sKey] = true;
                    var sName = pick(oRow, aNameFields);
                    aItems.push({ key: sKey, name: sName ? sName + " (" + sKey + ")" : sKey });
                }
                return aItems;
            }, []);
        },

        _loadOrders: function () {
            var oFilter = this.getView().getModel("filter").getData();
            var sCustomer = oFilter.customer || this._sLoggedInCustomer;
            if (!sCustomer) {
                return Promise.resolve();
            }

            var aFilters = [new Filter("Customer_Id", FilterOperator.EQ, sCustomer)];
            if (oFilter.consignee) {
                aFilters.push(new Filter("Consignee", FilterOperator.EQ, oFilter.consignee));
            }
            if (oFilter.plant) {
                aFilters.push(new Filter("Plant", FilterOperator.EQ, oFilter.plant));
            }

            var iRequest = ++this._iOrderRequest;

            return this._read("/Sal_Ord_HeaderSet", aFilters)
                .then(function (aRows) {
                    if (iRequest !== this._iOrderRequest) {
                        return;
                    }
                    this._aAllOrders = aRows.map(this._mapOrder.bind(this));
                    this.getView().getModel("ui").setProperty("/totalOrderCount", this._aAllOrders.length);
                    this._applyFilters();
                }.bind(this))
                .catch(function () {
                    if (iRequest !== this._iOrderRequest) {
                        return;
                    }
                    this._aAllOrders = [];
                    this.getView().getModel("ui").setProperty("/totalOrderCount", 0);
                    this._applyFilters();
                    MessageToast.show("Unable to load sales orders");
                }.bind(this));
        },

        _mapOrder: function (oRow) {
            var sCustomerKey = String(oRow.Customer_Id || "").replace(/^0+/, "");
            var oCustomer = (this.getView().getModel("orders").getProperty("/customers") || [])
                .find(function (oItem) {
                    return oItem.key === sCustomerKey;
                });
            var sDocumentDate = this._toIsoDate(oRow.SO_Doc_Date);
            var sPoDate = this._toIsoDate(oRow.PO_Date);

            return {
                id: oRow.Sales_Doc,
                salesOrder: oRow.Sales_Doc,
                salesDocument: oRow.Sales_Doc,
                type: oRow.Sales_Doc_Type,
                customer: oCustomer ? oCustomer.name : sCustomerKey,
                plant: oRow.Plant,
                paperMachine: oRow.Paper_machine,
                item: oRow.Item_num,
                documentDate: sDocumentDate,
                documentDateDisplay: this._formatDate(sDocumentDate),
                poNumber: oRow.PO_Number,
                poDate: sPoDate,
                poDateDisplay: this._formatDate(sPoDate),
                consigneeCode: oRow.Consignee,
                consigneeName: oRow.Consignee_name,
                description: oRow.Material_desc,
                gradeSpec: oRow.Material_no,
                selected: false
            };
        },

        _toIsoDate: function (vDate) {
            if (!vDate) {
                return "";
            }
            return vDate instanceof Date ? vDate.toISOString().slice(0, 10) : String(vDate).slice(0, 10);
        },

        _formatDate: function (sDate) {
            if (!sDate) {
                return "";
            }
            var aParts = sDate.split("-");
            return Number(aParts[1]) + "/" + Number(aParts[2]) + "/" + aParts[0];
        },

        /* ---------- Client-side search and date range ---------- */

        _applyFilters: function () {
            var oFilter = this.getView().getModel("filter").getData();
            var sSearch = (this.getView().getModel("ui").getProperty("/searchText") || "").trim().toLowerCase();
            var aFiltered = this._aAllOrders.filter(function (oOrder) {
                var bMatchesSearch = !sSearch || [
                    oOrder.salesOrder,
                    oOrder.type,
                    oOrder.customer,
                    oOrder.plant,
                    oOrder.paperMachine,
                    oOrder.item,
                    oOrder.poNumber,
                    oOrder.consigneeCode,
                    oOrder.description,
                    oOrder.gradeSpec
                ].some(function (sValue) {
                    return String(sValue || "").toLowerCase().includes(sSearch);
                });

                return bMatchesSearch
                    && (!oFilter.orderFromDate || oOrder.documentDate >= oFilter.orderFromDate)
                    && (!oFilter.orderToDate || oOrder.documentDate <= oFilter.orderToDate);
            });
            var oUi = this.getView().getModel("ui");
            oUi.setProperty("/filteredOrders", aFiltered);
            oUi.setProperty("/filteredCount", aFiltered.length);
            this._updateVisibleOrders();
        },

        _updateVisibleOrders: function () {
            var oUi = this.getView().getModel("ui");
            var aFiltered = oUi.getProperty("/filteredOrders") || [];
            var iDisplayCount = oUi.getProperty("/displayCount") || PAGE_SIZE;
            var aVisible = aFiltered.slice(0, iDisplayCount);
            oUi.setProperty("/visibleOrders", aVisible);
            oUi.setProperty("/visibleCount", aVisible.length);
            oUi.setProperty("/hasMore", aVisible.length < aFiltered.length);
            oUi.setProperty("/allSelected", aVisible.length > 0 && aVisible.every(function (oOrder) {
                return oOrder.selected;
            }));
        },

        /* ---------- Events ---------- */

        onApplyFilters: function () {
            this.getView().getModel("ui").setProperty("/displayCount", PAGE_SIZE);
            this._loadOrders();
        },

        onResetFilters: function () {
            var oFilters = this._getDefaultFilters();
            oFilters.customer = this._sLoggedInCustomer;
            this.getView().getModel("filter").setData(oFilters);
            this.getView().getModel("ui").setProperty("/searchText", "");
            this.getView().getModel("ui").setProperty("/displayCount", PAGE_SIZE);
            this._loadOrders();
        },

        onSearchOrders: function (oEvent) {
            this.getView().getModel("ui").setProperty("/searchText", oEvent.getParameter("newValue") || oEvent.getSource().getValue() || "");
            this.getView().getModel("ui").setProperty("/displayCount", PAGE_SIZE);
            this._applyFilters();
        },

        onShowMore: function () {
            var oUi = this.getView().getModel("ui");
            oUi.setProperty("/displayCount", oUi.getProperty("/displayCount") + PAGE_SIZE);
            this._updateVisibleOrders();
        },

        onToggleAllRows: function (oEvent) {
            var bSelected = oEvent.getParameter("selected");
            (this.getView().getModel("ui").getProperty("/visibleOrders") || []).forEach(function (oOrder) {
                oOrder.selected = bSelected;
            });
            this.getView().getModel("ui").setProperty("/visibleOrders", this.getView().getModel("ui").getProperty("/visibleOrders"));
            this.getView().getModel("ui").setProperty("/allSelected", bSelected);
        },

        onRowSelectionChange: function () {
            this._updateVisibleOrders();
        },

        onSettings: function () {
            if (!this._oSettingsDialog) {
                this._oSettingsDialog = new ViewSettingsDialog({
                    title: this.getView().getModel("i18n").getResourceBundle().getText("tableSettings"),
                    sortItems: [
                        new ViewSettingsItem({ text: "Sales Order", key: "salesOrder", selected: true }),
                        new ViewSettingsItem({ text: "Order Type", key: "type" }),
                        new ViewSettingsItem({ text: "Customer", key: "customer" }),
                        new ViewSettingsItem({ text: "Document Date", key: "documentDate" })
                    ],
                    confirm: this.onSettingsConfirm.bind(this)
                });
            }
            this._oSettingsDialog.open();
        },

        onSettingsConfirm: function (oEvent) {
            var oSortItem = oEvent.getParameter("sortItem");
            var oBinding = this.byId("idSalesOrdersTable").getBinding("items");
            if (oSortItem && oBinding) {
                oBinding.sort(new Sorter(oSortItem.getKey(), oEvent.getParameter("sortDescending")));
            }
        },

        onOrderEnquiry: function () {
            this.getOwnerComponent().getRouter().navTo("RouteOrderEnquiry");
        },

        onCreateSalesOrder: function () {
            this.getOwnerComponent().getRouter().navTo("RouteCreateSalesOrder");
        },

        onExport: function () {
            MessageToast.show("Sales order export requested");
        },

        onSalesOrderPress: function (oEvent) {
            var oOrder = oEvent.getSource().getBindingContext("ui").getObject();
            this.getOwnerComponent().getRouter().navTo("RouteSalesOrderDetails", {
                orderId: oOrder.id
            });
        },

        onCopyOrder: function () {
            MessageToast.show("Sales order copied");
        },

        onDownloadOrder: function () {
            MessageToast.show("Sales order download requested");
        }
    });
});