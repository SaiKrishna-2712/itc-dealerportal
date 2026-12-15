sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/export/Spreadsheet"
], (BaseController, Device, MessageToast, JSONModel, Filter, FilterOperator, Spreadsheet) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockBidReport", {

        onInit() {
            // Mock data: dropdown options + report rows
            const oMockModel = new JSONModel();
            oMockModel.loadData(
                sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/stockBidReport.json")
            );
            this.getView().setModel(oMockModel, "mock");

            // UI state
            this.getView().setModel(new JSONModel({
                filtersVisible: true,
                resultsVisible: false,
                filters: {
                    stockLotRefNo: "2U120260227",
                    salesOfficeFrom: "1000",
                    salesOfficeTo: "1999",
                    plantFrom: "1000",
                    plantTo: "1999",
                    status: "Active",
                    customer: "Acme Paper Ltd.",
                    paperMachine: "PM01"
                },
                results: []
            }), "ui");
        },

        onToggleFilters() {
            const oUi = this.getView().getModel("ui");
            oUi.setProperty("/filtersVisible", !oUi.getProperty("/filtersVisible"));
        },

        onSearch() {
            const oUi = this.getView().getModel("ui");
            const aResults = this.getView().getModel("mock").getProperty("/results") || [];

            oUi.setProperty("/results", aResults);
            oUi.setProperty("/resultsVisible", true);

            const oSearchField = this.byId("idBidReportTableSearch");
            if (oSearchField) {
                oSearchField.setValue("");
            }
            const oBinding = this.byId("idBidReportTable").getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
        },

        onTableSearch(oEvent) {
            const sQuery = (oEvent.getParameter("newValue") ?? oEvent.getParameter("query") ?? "").trim();
            const oBinding = this.byId("idBidReportTable").getBinding("items");
            if (!oBinding) {
                return;
            }
            if (!sQuery) {
                oBinding.filter([]);
                return;
            }
            const aFields = [
                "customer", "stockLotRefNo", "oldSalesOrder", "oldSalesItem", "oldCustomer",
                "oldCustomerName", "matClassification", "statusOfSlotItem", "plant"
            ];
            oBinding.filter(new Filter({
                filters: aFields.map((sField) => new Filter(sField, FilterOperator.Contains, sQuery)),
                and: false
            }));
        },

        onExport() {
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
            }).build().finally(() => { /* no-op */ });
        },

        onSettings() {
            MessageToast.show("Table settings - to be implemented");
        },

        onMultiSelect() {
            MessageToast.show("Multiple selection - to be implemented");
        }

    });
});