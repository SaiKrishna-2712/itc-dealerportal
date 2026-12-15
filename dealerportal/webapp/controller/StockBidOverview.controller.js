sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/export/Spreadsheet"
], (BaseController, MessageToast, JSONModel, Filter, FilterOperator, Sorter, Spreadsheet) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockBidOverview", {

        _bSortDescending: false,

        onInit() {
            const oModel = new JSONModel();
            oModel.loadData(
                sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/stockBidOverview.json")
            ).then(() => {
                this._buildKpiTiles(oModel);
            });
            this.getView().setModel(oModel, "ovw");
        },

        // Maps mock /kpis to the same tile structure used by the dashboard
        _buildKpiTiles(oModel) {
            const oKpis = oModel.getProperty("/kpis") || {};
            oModel.setProperty("/dashboardKPI", [
                { key: "totalBiddings", label: "Total Biddings", value: oKpis.totalBiddings || 0, tone: "total" },
                { key: "openForBidding", label: "Open for Bidding", value: oKpis.openForBidding || 0, tone: "open" },
                { key: "completed", label: "Completed", value: oKpis.completed || 0, tone: "done" },
                { key: "soCreated", label: "SO Created", value: oKpis.soCreated || 0, tone: "so" }
            ]);
        },

        formatStatusState(sStatus) {
            switch (sStatus) {
                case "Open":
                    return "Information";
                case "Submitted":
                case "Under Evaluation":
                    return "Warning";
                case "Closed":
                case "SO Created":
                case "Completed":
                    return "Success";
                default:
                    return "None";
            }
        },

        onTableSearch(oEvent) {
            const sQuery = (oEvent.getParameter("newValue") ?? oEvent.getParameter("query") ?? "").trim();
            const oBinding = this.byId("idBidOverviewTable").getBinding("items");
            if (!oBinding) {
                return;
            }
            if (!sQuery) {
                oBinding.filter([]);
                return;
            }
            const aFields = ["lotRefNo", "uploadedOn", "biddingPeriod", "invitedDealers", "bidsReceived", "status"];
            oBinding.filter(new Filter({
                filters: aFields.map((sField) => new Filter(sField, FilterOperator.Contains, sQuery)),
                and: false
            }));
        },

        onSortLot() {
            this._bSortDescending = !this._bSortDescending;
            this.byId("idBidOverviewTable").getBinding("items")
                .sort(new Sorter("lotRefNo", this._bSortDescending));
        },

        onLotPress(oEvent) {
            const oCtx = oEvent.getSource().getBindingContext("ovw");
            const oDialog = this.byId("idStocksDialog");
            oDialog.bindElement({ path: oCtx.getPath(), model: "ovw" });
            oDialog.open();
        },

        onCloseStocksDialog() {
            this.byId("idStocksDialog").close();
        },

        onRowAction(oEvent) {
            const oCtx = oEvent.getSource().getBindingContext("ovw");
            MessageToast.show(`Actions for ${oCtx.getProperty("lotRefNo")} - to be implemented`);
        },

        onExport() {
            const aData = this.getView().getModel("ovw").getProperty("/bids") || [];
            const aCols = [
                { label: "Lot/Reference No.", property: "lotRefNo" },
                { label: "Uploaded On", property: "uploadedOn" },
                { label: "Bidding Period", property: "biddingPeriod" },
                { label: "Invited Dealers", property: "invitedDealers" },
                { label: "Bids Received", property: "bidsReceived" },
                { label: "Status", property: "status" }
            ];
            new Spreadsheet({
                workbook: { columns: aCols },
                dataSource: aData,
                fileName: "Bid_Overview.xlsx"
            }).build().finally(() => { /* no-op */ });
        }

    });
});