sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Sorter",
    "sap/m/MessageToast",
    "sap/m/ViewSettingsDialog",
    "sap/m/ViewSettingsItem"
], function (Controller, JSONModel, Sorter, MessageToast, ViewSettingsDialog, ViewSettingsItem) {
    "use strict";

    var PAGE_SIZE = 15;

    return Controller.extend("com.itc.dealerportal.controller.SalesOrderManagement", {
        onInit: function () {
            this.getView().setModel(new JSONModel({}), "orders");
            this.getView().setModel(new JSONModel(this._getDefaultFilters()), "filter");
            this.getView().setModel(new JSONModel(this._getDefaultUi()), "ui");
            this._aAllOrders = [];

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
            this._loadOrders();
        },

        _loadOrders: function () {
            var oModel = this.getView().getModel("orders");
            oModel.loadData(sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/salesOrders.json"))
                .then(function () {
                    this._aAllOrders = oModel.getProperty("/orders") || [];
                    this._aAllOrders.forEach(function (oOrder) {
                        oOrder.documentDateDisplay = this._formatDate(oOrder.documentDate);
                        oOrder.poDateDisplay = this._formatDate(oOrder.poDate);
                    }.bind(this));
                    this.getView().getModel("ui").setProperty("/totalOrderCount", oModel.getProperty("/totalCount") || this._aAllOrders.length);
                    this._applyFilters();
                }.bind(this))
                .catch(function () {
                    MessageToast.show("Unable to load sales orders");
                });
        },

        _formatDate: function (sDate) {
            if (!sDate) {
                return "";
            }
            var aParts = sDate.split("-");
            return Number(aParts[1]) + "/" + Number(aParts[2]) + "/" + aParts[0];
        },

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
                    oOrder.salesDocument,
                    oOrder.item,
                    oOrder.poNumber,
                    oOrder.consigneeCode
                ].some(function (sValue) {
                    return String(sValue || "").toLowerCase().includes(sSearch);
                });

                return bMatchesSearch
                    && (!oFilter.customer || oOrder.customer === oFilter.customer)
                    && (!oFilter.consignee || oOrder.consigneeCode === oFilter.consignee)
                    && (!oFilter.plant || oOrder.plant === oFilter.plant)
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

        onApplyFilters: function () {
            this.getView().getModel("ui").setProperty("/displayCount", PAGE_SIZE);
            this._applyFilters();
        },

        onResetFilters: function () {
            this.getView().getModel("filter").setData(this._getDefaultFilters());
            this.getView().getModel("ui").setProperty("/searchText", "");
            this.getView().getModel("ui").setProperty("/displayCount", PAGE_SIZE);
            this._applyFilters();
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
