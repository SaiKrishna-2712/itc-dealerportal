sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/Device",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/BusyIndicator",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/Locale",
    "sap/ui/core/Fragment"
], (BaseController, Device, MessageToast, JSONModel, Filter, FilterOperator, BusyIndicator, DateFormat, Locale, Fragment) => {
    "use strict";

    return BaseController.extend("com.itc.dealerportal.controller.StockLotDashboard", {

        onInit() {
            var oDashboardModel = new JSONModel();
            this.getView().setModel(oDashboardModel, "dash");

            this.getRouter().getRoute("RouteStockLotDashboard")
                .attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function () {
            // this._loadDashboard();
            this.getDashboardData();
        },

        getDashboardData: function () {
            var that = this;
            var oDataModel = this.getOwnerComponent().getModel("stockLotOdataModel");
            var oDashboardModel = this.getView().getModel("dash");
            var sUrl = "/getstocklotdashboard";

            oDataModel.read(sUrl, {
                success: function (oData) {

                    console.log(oData);
                    that._processDashboardData(oData, oDashboardModel);
                },
                error: function (oError) {
                    MessageToast.show("Unable to load dashboard data");
                }
            });
        },

        _processDashboardData: function (oData, oDashboardModel) {
            var oResult = (oData && oData.getstocklotdashboard) || {};
            var aStatusCounts = oResult.statusCounts || [];
            var aAuctions = oResult.auctions || [];

            // { "OPEN": 1, ... }
            var mCounts = aStatusCounts.reduce(function (mAcc, oItem) {
                mAcc[oItem.status] = oItem.count;
                return mAcc;
            }, {});

            var aKPI = [
                { key: "totalBiddings", label: "Total Biddings", value: oResult.totalBiddings || 0, tone: "total" },
                { key: "openForBidding", label: "Open for Bidding", value: oResult.openForBidding || 0, tone: "open" },
                { key: "completed", label: "Completed", value: oResult.closedAuctions || 0, tone: "done" },
                // Not a field in the response; "SO_CREATED" is an assumed status code
                { key: "soCreated", label: "SO Created", value: mCounts.SO_CREATED || 0, tone: "so" }
            ];

            var oDateFormat = DateFormat.getDateInstance({ pattern: "dd MMM yyyy" }, new Locale("en-US"));
            var oDateTimeFormat = DateFormat.getDateTimeInstance({ pattern: "dd MMM yyyy, hh:mm a" }, new Locale("en-US"));

            var aRows = aAuctions.map(function (oAuction) {
                return {
                    lotNo: oAuction.referenceNo,
                    stockType: oAuction.stockType,
                    uploadedOn: this._formatServiceDate(oAuction.uploadedAt, oDateFormat),
                    biddingStart: this._formatServiceDate(oAuction.startDateTime, oDateTimeFormat),
                    biddingEnd: this._formatServiceDate(oAuction.validityEndDateTime, oDateTimeFormat),
                    invitedDealers: oAuction.invitedDealersCount || 0,
                    bidsReceived: oAuction.bidsReceived || 0,
                    status: this._getStatusText(oAuction.status)
                };
            }, this);

            oDashboardModel.setProperty("/dashboardKPI", aKPI);
            oDashboardModel.setProperty("/dashboardAuctions", aRows);
        },

        // Converts "/Date(1796809817068+0000)/" (or a Date object) to display text
        _formatServiceDate: function (vDate, oFormat) {
            if (!vDate) {
                return "";
            }
            if (vDate instanceof Date) {
                return oFormat.format(vDate);
            }
            var aMatch = /\/Date\((-?\d+)/.exec(vDate);
            return aMatch ? oFormat.format(new Date(Number(aMatch[1]))) : "";
        },

        _getStatusText: function (sStatus) {
            // Only "OPEN" appears in the sample; confirm the other codes with the backend
            var mStatus = {
                OPEN: "Open",
                SUBMITTED: "Submitted",
                CLOSED: "Closed",
                UNDER_EVALUATION: "Under Evaluation",
                SO_CREATED: "SO Created",
                COMPLETED: "Completed"
            };
            return mStatus[sStatus] || sStatus || "";
        },



        // ---- OData V2 function import: getDashboardData ----
        // _loadDashboard: function () {
        //     var oModel = this.getOwnerComponent().getModel("stockLotOdataModel");
        //     var oDash = this.getView().getModel("dash");

        //     // Don't block the page: tiles keep mock values if the API is unavailable
        //     oModel.metadataLoaded().then(function () {
        //         oModel.callFunction("/getstocklotdashboard", {
        //             method: "GET",
        //             success: function (oData) {
        //                 oDash.setProperty("/data", this._mapDashboard(oData, oDash.getProperty("/data")));
        //             }.bind(this),
        //             error: function (oError) {
        //                 MessageToast.show("Unable to load dashboard data");
        //                 console.error(oError);
        //             }
        //         });
        //     }.bind(this)).catch(function (oError) {
        //         console.error("Stock lot service metadata failed to load", oError);
        //     });
        // },

        // TODO: adjust field names once the real response is known
        _mapDashboard: function (oData, aTiles) {
            var oRes = (oData && (oData.getstocklotdashboard || (oData.results && oData.results[0]))) || oData || {};
            return (aTiles || []).map(function (oTile) {
                return Object.assign({}, oTile, {
                    value: oRes[oTile.key] !== undefined ? oRes[oTile.key] : oTile.value
                });
            });
        },

        formatStatusState: function (sStatus) {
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

        onSearch: function (oEvent) {
            var sQuery = (oEvent.getParameter("query") !== undefined
                ? oEvent.getParameter("query")
                : oEvent.getParameter("newValue")) || "";
            var aFilters = sQuery
                ? [new Filter("lotNo", FilterOperator.Contains, sQuery)]
                : [];
            this.byId("stockLotTable").getBinding("items").filter(aFilters);
        },

        onCreateStockLot: function () {
            this.getRouter().navTo("RouteCreateStockLot");
        },

        onLotPress: function (oEvent) {
            var oLink = oEvent.getSource();
            var oCtx = oLink.getBindingContext("dash");
            var oRow = oCtx ? oCtx.getObject() : {};
            var sRef = oRow.lotNo || oLink.getText();

            this._openLotDialog().then(function (oDialog) {
                var oDetail = oDialog.getModel("detail");
                oDetail.setData({
                    busy: true,
                    header: {
                        referenceNo: sRef,
                        biddingPeriod: (oRow.biddingStart || "") + " - " + (oRow.biddingEnd || ""),
                        stockType: oRow.stockType || "-",
                        status: oRow.status || "",
                        state: this.formatStatusState(oRow.status),
                        totalInvitedDealers: oRow.invitedDealers,
                        totalBidsReceived: oRow.bidsReceived
                    },
                    items: []
                });
                oDialog.open();
                this._loadLotDetails(sRef, oDetail);
            }.bind(this));
        },

        _openLotDialog: function () {
            if (!this._pLotDialog) {
                this._pLotDialog = Fragment.load({
                    id: this.getView().getId(),
                    name: "com.itc.dealerportal.view.fragments.StockLotDetails",
                    controller: this
                }).then(function (oDialog) {
                    oDialog.setModel(new JSONModel({ busy: false, header: {}, items: [] }), "detail");
                    this.getView().addDependent(oDialog);
                    return oDialog;
                }.bind(this));
            }
            return this._pLotDialog;
        },

        _loadLotDetails: function (sRef, oDetail) {
            var oDataModel = this.getOwnerComponent().getModel("stockLotOdataModel");

            oDataModel.read("/getAuctionStockLotDetails", {
                urlParameters: { referenceNo: "'" + sRef + "'" },
                success: function (oData) {
                    var oRes = (oData && oData.getAuctionStockLotDetails) || oData || {};
                    var aLots = Array.isArray(oRes.stockLots) ? oRes.stockLots : ((oRes.stockLots && oRes.stockLots.results) || []);
                    var fNum = function (v) {
                        return (v === null || v === undefined || v === "") ? "" : parseFloat(v);
                    };

                    oDetail.setProperty("/header/stockType", oRes.stockType || "-");
                    oDetail.setProperty("/header/totalInvitedDealers", oRes.totalInvitedDealers);
                    oDetail.setProperty("/header/totalBidsReceived", oRes.totalBidsReceived);
                    oDetail.setProperty("/items", aLots.map(function (o) {
                        return {
                            lotNumber: o.lotNumber,
                            machine: o.machine,
                            materialNo: o.materialNo,
                            prod_code: o.prod_code,
                            packing: o.packing,
                            gsm: fNum(o.gsm),
                            width: fNum(o.width),
                            length: fNum(o.length),
                            roll_od: o.roll_od,
                            coreType: o.coreType,
                            age: o.age,
                            net_wt: fNum(o.net_wt),
                            plant: o.plant,
                            sloc: o.sloc,
                            orderId: o.orderId,
                            item: o.item
                        };
                    }));
                    oDetail.setProperty("/busy", false);
                },
                error: function () {
                    oDetail.setProperty("/busy", false);
                    MessageToast.show("Unable to load stock lot details");
                }
            });
        },

        onCloseDetails: function () {
            this._pLotDialog.then(function (oDialog) {
                oDialog.close();
            });
        },

        onExport: function () {
            // TODO: implement with sap.ui.export.Spreadsheet once real data is wired
            MessageToast.show("Export not available yet");
        }
    });
});