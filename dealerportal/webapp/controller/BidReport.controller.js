sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/m/MessageToast",
    "sap/ui/export/Spreadsheet"
], function (Controller, JSONModel, Filter, FilterOperator, MessageToast, Spreadsheet) {
    "use strict";

    const REQUIRED_FIELDS = [
        "stockLotRefNo", "salesOfficeFrom", "salesOfficeTo",
        "plantFrom", "plantTo", "status", "customer", "paperMachine"
    ];

    return Controller.extend("com.itc.dealerportal.controller.BidReport", {

        onInit: function () {
            // Mock data (dropdown options + report rows)
            const oMockModel = new JSONModel();
            oMockModel.loadData(
                sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/BidReport.json")
            );
            this.getView().setModel(oMockModel, "mock");

            // UI state
            this.getView().setModel(new JSONModel({
                filtersVisible: true,
                resultsVisible: false,
                searchEnabled: false,
                filters: {
                    stockLotRefNo: "",
                    salesOfficeFrom: "",
                    salesOfficeTo: "",
                    plantFrom: "",
                    plantTo: "",
                    status: "",
                    customer: "",
                    paperMachine: ""
                },
                results: []
            }), "ui");
        },

        onFilterChange: function () {
            // defer so ComboBox/Input value is committed to the model first
            setTimeout(this._updateSearchState.bind(this), 0);
        },

        _updateSearchState: function () {
            const oUi = this.getView().getModel("ui");
            const oFilters = oUi.getProperty("/filters");
            const bAllFilled = REQUIRED_FIELDS.every(function (sKey) {
                return !!(oFilters[sKey] && String(oFilters[sKey]).trim());
            });
            oUi.setProperty("/searchEnabled", bAllFilled);
        },

        onToggleFilters: function () {
            const oUi = this.getView().getModel("ui");
            oUi.setProperty("/filtersVisible", !oUi.getProperty("/filtersVisible"));
        },

        onSearch: function () {
            const oUi = this.getView().getModel("ui");
            const aResults = this.getView().getModel("mock").getProperty("/results") || [];

            oUi.setProperty("/results", aResults);
            oUi.setProperty("/resultsVisible", true);
        },

        onTableSearch: function (oEvent) {
            const sQuery = (oEvent.getParameter("newValue") || "").trim();
            const oBinding = this.byId("bidReportTable").getBinding("items");
            if (!sQuery) {
                oBinding.filter([]);
                return;
            }
            const aFields = [
                "customer", "stockLotRefNo", "oldSalesOrder", "oldSalesItem",
                "oldCustomer", "oldCustomerName", "matClassification",
                "statusOfSlotItem", "plant"
            ];
            oBinding.filter(new Filter({
                filters: aFields.map(function (sField) {
                    return new Filter(sField, FilterOperator.Contains, sQuery);
                }),
                and: false
            }));
        },

        onExport: function () {
            const aData = this.getView().getModel("ui").getProperty("/results");
            const aCols = [
                { label: "Customer", property: "customer" },
                { label: "Stock lot Ref No", property: "stockLotRefNo" },
                { label: "Old Sales Order", property: "oldSalesOrder" },
                { label: "Old Sales Item", property: "oldSalesItem" },
                { label: "Old Customer", property: "oldCustomer" },
                { label: "Old Customer Name", property: "oldCustomerName" },
                { label: "Mat Classification", property: "matClassification" },
                { label: "Status Of Slot Item", property: "statusOfSlotItem" },
                { label: "Plant", property: "plant" }
            ];
            new Spreadsheet({
                workbook: { columns: aCols },
                dataSource: aData,
                fileName: "Bid_Report.xlsx"
            }).build().finally(function () { /* no-op */ });
        },

        onSettings: function () {
            MessageToast.show("Table settings - to be implemented");
        },

        onMultiSelect: function () {
            MessageToast.show("Multiple selection - to be implemented");
        }
    });
});