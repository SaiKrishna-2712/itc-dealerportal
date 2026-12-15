sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/export/Spreadsheet"
], (BaseController, MessageToast, JSONModel, Filter, FilterOperator, Spreadsheet) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockBidEvaluation", {

        onInit() {
            const oMockModel = new JSONModel();
            oMockModel.loadData(
                sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/stockBidEvaluation.json")
            );
            this.getView().setModel(oMockModel, "mock");

            this.getView().setModel(new JSONModel(this._getInitialState()), "ui");
        },

        _getInitialState() {
            return {
                mode: "list",
                searched: false,
                filtersVisible: true,
                filters: {
                    lotRefNo: "2U120260227",
                    customer: ""
                },
                summary: {},
                rows: [],
                selected: null,
                remarks: ""
            };
        },

        onToggleFilters() {
            const oUi = this.getView().getModel("ui");
            oUi.setProperty("/filtersVisible", !oUi.getProperty("/filtersVisible"));
        },

        onSearch() {
            const oUi = this.getView().getModel("ui");
            const oMock = this.getView().getModel("mock");
            const oInput = this.byId("idEvalLotRef");
            const sLot = (oUi.getProperty("/filters/lotRefNo") || "").trim();

            if (!sLot) {
                oInput.setValueState("Error");
                oInput.setValueStateText("Enter a stock lot reference number");
                return;
            }
            oInput.setValueState("None");

            const oLot = oMock.getProperty("/lot") || {};
            const sCustomer = oUi.getProperty("/filters/customer");

            this._resetSelection();
            this._clearTableSearch();

            if (sLot.toUpperCase() !== String(oLot.lotRefNo || "").toUpperCase()) {
                oUi.setProperty("/rows", []);
                oUi.setProperty("/summary", {});
                oUi.setProperty("/searched", false);
                MessageToast.show("No bids found for this lot");
                return;
            }

            const aRows = (oMock.getProperty("/rows") || []).filter(
                (oRow) => !sCustomer || oRow.customerName === sCustomer
            );
            oUi.setProperty("/summary", oLot);
            oUi.setProperty("/rows", aRows);
            oUi.setProperty("/searched", true);
        },

        onRowSelect(oEvent) {
            const oItem = oEvent.getParameter("listItem");
            this.getView().getModel("ui").setProperty(
                "/selected",
                oItem ? oItem.getBindingContext("ui").getObject() : null
            );
        },

        onApprove() {
            const oUi = this.getView().getModel("ui");
            if (!oUi.getProperty("/selected")) {
                MessageToast.show("Select a bid to approve");
                return;
            }
            oUi.setProperty("/remarks", "");
            oUi.setProperty("/mode", "detail");
        },

        onConfirm() {
            const oUi = this.getView().getModel("ui");
            MessageToast.show(`Bid approved for ${oUi.getProperty("/selected/customerName")}`);
            oUi.setProperty("/mode", "list");
            this._resetSelection();
        },

        onNavBack() {
            this.getView().getModel("ui").setProperty("/mode", "list");
        },

        onCancel() {
            const oUi = this.getView().getModel("ui");
            if (oUi.getProperty("/mode") === "detail") {
                oUi.setProperty("/mode", "list");
                return;
            }
            // list mode: reset the whole page
            this._resetSelection();
            this._clearTableSearch();
            oUi.setData(this._getInitialState());
        },

        onTableSearch(oEvent) {
            const sQuery = (oEvent.getParameter("newValue") ?? oEvent.getParameter("query") ?? "").trim();
            const oBinding = this.byId("idEvalTable").getBinding("items");
            if (!oBinding) {
                return;
            }
            if (!sQuery) {
                oBinding.filter([]);
                return;
            }
            const aFields = [
                "gsm", "width", "length", "roll", "net", "floorPrice", "dealerQuotation",
                "customer", "customerName", "availableBidQty", "bidQty", "maxQuote", "materialClass"
            ];
            oBinding.filter(new Filter({
                filters: aFields.map((sField) => new Filter(sField, FilterOperator.Contains, sQuery)),
                and: false
            }));
        },

        onExport() {
            const aData = this.getView().getModel("ui").getProperty("/rows") || [];
            const aCols = [
                { label: "GSM", property: "gsm" },
                { label: "Width", property: "width" },
                { label: "Length", property: "length" },
                { label: "Roll", property: "roll" },
                { label: "Net", property: "net" },
                { label: "Floor Price", property: "floorPrice" },
                { label: "Dealer Quotation", property: "dealerQuotation" },
                { label: "Customer", property: "customer" },
                { label: "Customer Name", property: "customerName" },
                { label: "Available Bid Quantity", property: "availableBidQty" },
                { label: "Bid Quantity", property: "bidQty" },
                { label: "Max Quote by No. of Customers", property: "maxQuote" },
                { label: "Material Class", property: "materialClass" }
            ];
            new Spreadsheet({
                workbook: { columns: aCols },
                dataSource: aData,
                fileName: "Bid_Evaluation.xlsx"
            }).build().finally(() => { /* no-op */ });
        },

        onSettings() {
            MessageToast.show("Table settings - to be implemented");
        },

        _resetSelection() {
            const oTable = this.byId("idEvalTable");
            if (oTable) {
                oTable.removeSelections(true);
            }
            this.getView().getModel("ui").setProperty("/selected", null);
        },

        _clearTableSearch() {
            const oSearch = this.byId("idEvalTableSearch");
            if (oSearch) {
                oSearch.setValue("");
            }
            const oBinding = this.byId("idEvalTable") && this.byId("idEvalTable").getBinding("items");
            if (oBinding) {
                oBinding.filter([]);
            }
        }

    });
});