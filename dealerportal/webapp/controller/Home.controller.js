sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageToast",
    "sap/viz/ui5/format/ChartFormatter",
    "sap/viz/ui5/api/env/Format",
    "com/itc/dealerportal/utils/formatter"

], (Controller, JSONModel, DateFormat, MessageToast, ChartFormatter, Format, formatter) => {
    "use strict";
    formatter: formatter;

    var TONE = {
        blue: "#bcdcfc",
        green: "#6fcf97",
        tan: "#d6c38f",
        purple: "#b8a3e0"
    };

    function sum(list) {
        return list.reduce(function (total, item) {
            return total + item.value;
        }, 0);
    }

    return Controller.extend("com.itc.dealerportal.controller.Home", {
        onInit() {
            this._setCurrentDate();
            
            this._initDispatchChart();
            this._initOrderStatusChart();
            this._initStockLotChart();
            this._initPaymentStatusChart();
            this._initOpenItemsChart();

            this._initHomeData();
        },

        _initHomeData: function () {
            var mAppViewModel = this.getOwnerComponent().getModel("mAppViewModel");
            var sUrl = sap.ui.require.toUrl("com/itc/dealerportal/images/heroBanner.png");
            mAppViewModel.setProperty("/heroBannerImg", 'url("' + sUrl + '")');

            var oTiles = [
                {
                    "title": "Order Placed",
                    "subtitle": "Senior Consultant, Department Sales & Distribution",
                    "footer": "12% vs last month",
                    "unit": "",
                    "kpivalue": 24,
                    "scale": "k",
                    "color": "Error",
                    "trend": "Up"
                },
                {
                    "title": "Acknowledged",
                    "subtitle": "Subtitle for Activity",
                    "footer": "Current Quarter",
                    "unit": "",
                    "kpivalue": 16,
                    "scale": "",
                    "color": "Error",
                    "trend": "Down"
                },
                {
                    "title": "Order Value",
                    "subtitle": "Approval Needed",
                    "footer": "Current Quarter",
                    "unit": "EUR",
                    "kpivalue": 12,
                    "scale": "",
                    "color": "Error",
                    "trend": "Down"
                }
            ];

            var oApps = [
                {
                    "title": "Order Enquiry",
                    "subtitle": "Open and cleared items",
                    "icon": "sap-icon://document"
                },
                {
                    "title": "Sales Order Entry",
                    "subtitle": "Create and track sales orders",
                    "icon": "sap-icon://cart"
                },
                {
                    "title": "Stock Lot Bidding",
                    "subtitle": "View lots and submit bids",
                    "icon": "sap-icon://search"
                },
                {
                    "title": "Payment",
                    "subtitle": "View lots and submit bids",
                    "icon": "sap-icon://credit-card"
                },
            ];

            var oAodData = [
                { bucket: "0 - 30 Days", percent: 45, tone: "green", amount: "₹ 0.00" },
                { bucket: "31 - 60 Days", percent: 40, tone: "orange", amount: "₹ 24,481" },
                { bucket: "61 - 90 Days", percent: 85, tone: "orange", amount: "₹ 0.00" },
                { bucket: "90 Days & Above", percent: 70, tone: "red", amount: "₹ 49,854,341" }
            ];

            mAppViewModel.setProperty("/aging", oAodData);
            mAppViewModel.setProperty("/apps", oApps);
            mAppViewModel.setProperty("/tiles", oTiles);
        },

        _initDispatchChart: function () {
            Format.numericFormatter(ChartFormatter.getInstance());
            var formatPattern = ChartFormatter.DefaultPattern;
            var oVizFrame = this.byId("idVizFrame");

            oVizFrame.setVizProperties({
                interaction: {
                    selectability: {
                        mode: "none"
                    }
                },
                plotArea: {
                    dataLabel: { visible: true, formatString: formatPattern.SHORTFLOAT_MFD2 },
                    dataPointStyle: {
                        rules: [
                            {
                                dataContext: { Label: "Dispatch Created" },
                                properties: { color: "#bcdfff" },
                                displayName: "Dispatch Created"
                            },
                            {
                                dataContext: { Label: "Dispatched" },
                                properties: { color: "#afcae8" },
                                displayName: "Dispatched"
                            },
                            {
                                dataContext: { Label: "In Transit" },
                                properties: { color: "#b4f4d1" },
                                displayName: "In Transit"
                            },
                            {
                                dataContext: { Label: "Delivered" },
                                properties: { color: "#d2bcfa" },
                                displayName: "Delivered"
                            }
                        ]
                    }
                },
                valueAxis: {
                    label: { formatString: formatPattern.SHORTFLOAT },
                    title: { visible: false }
                },
                categoryAxis: { title: { visible: false } },
                title: { visible: false },
                legend: { visible: false }
            });

            this._loadDispatchData();


            // var oPopOver = this.byId("idPopOver");
            // oPopOver.connect(oVizFrame.getVizUid());
            // oPopOver.setFormatString(formatPattern.STANDARDFLOAT);
        },

        _loadDispatchData: function () {
            var oAppModel = this.getOwnerComponent().getModel("mAppViewModel");
            var sUrl = sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/dispatchdata.json");

            fetch(sUrl)
                .then(function (oResponse) { return oResponse.json(); })
                .then(function (oData) {
                    // Only the /dispatch node is touched; everything else stays intact
                    oAppModel.setProperty("/dispatch", oData.data);
                })
                .catch(function (oError) {
                    console.error("Failed to load dispatch data", oError);
                });
        },

        _initOrderStatusChart: function () {
            var oVizFrame = this.byId("idOrderStatusVizFrame");

            oVizFrame.setVizProperties({
                general: {
                    layout: {
                        padding: 0          // default is larger, so the ring gets more room
                    }
                },
                interaction: { selectability: { mode: "none" } },
                plotArea: {
                    drawingEffect: "normal",
                    dataLabel: {
                        visible: true,
                        type: "percentage",
                        formatString: "0%"
                    },
                    dataPointStyle: {
                        rules: [
                            { dataContext: { Status: "Open" }, properties: { color: "#BBD9FF" }, displayName: "Open" },
                            { dataContext: { Status: "Acknowledged" }, properties: { color: "#5FBF8A" }, displayName: "Acknowledged" },
                            { dataContext: { Status: "In Dispatch" }, properties: { color: "#D6BE85" }, displayName: "In Dispatch" },
                            { dataContext: { Status: "Completed" }, properties: { color: "#A99BDD" }, displayName: "Completed" }
                        ]
                    }
                },
                title: { visible: false },
                legend: { visible: false }
            });

            this._loadOrderStatusData();
        },

        _loadOrderStatusData: function () {
            var oAppModel = this.getOwnerComponent().getModel("mAppViewModel");
            var sUrl = sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/orderStatus.json");

            fetch(sUrl)
                .then(function (oResponse) { return oResponse.json(); })
                .then(function (oData) {
                    var aStatus = oData.data;
                    var iTotal = aStatus.reduce(function (iSum, oItem) {
                        return iSum + Number(oItem.value);
                    }, 0);

                    // Only these two nodes are touched; other model data stays intact
                    oAppModel.setProperty("/orderStatus", aStatus);
                    oAppModel.setProperty("/orderStatusTotal", iTotal);
                })
                .catch(function (oError) {
                    console.error("Failed to load order status data", oError);
                });
        },

        _initStockLotChart: function () {
            var oVizFrame = this.byId("idStockLotVizFrame");

            oVizFrame.setVizProperties({
                general: {
                    layout: {
                        padding: 0          // default is larger, so the ring gets more room
                    }
                },
                interaction: { selectability: { mode: "none" } },
                plotArea: {
                    drawingEffect: "normal",
                    dataLabel: {
                        visible: true,
                        type: "percentage",
                        formatString: "0%"
                    },
                    dataPointStyle: {
                        rules: [
                            { dataContext: { Status: "Applications Recieved" }, properties: { color: "#BBD9FF" }, displayName: "Applications Recieved" },
                            { dataContext: { Status: "Under Review" }, properties: { color: "#5FBF8A" }, displayName: "Acknowledged" },
                            { dataContext: { Status: "Approved / Won" }, properties: { color: "#D6BE85" }, displayName: "Approved / Won" },
                            { dataContext: { Status: "Not Approved" }, properties: { color: "#A99BDD" }, displayName: "Not Approved" }
                        ]
                    }
                },
                title: { visible: false },
                legend: { visible: false }
            });

            this._loadStockLotData();
        },

        _loadStockLotData: function () {
            var oAppModel = this.getOwnerComponent().getModel("mAppViewModel");
            var sUrl = sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/stockLot.json");

            fetch(sUrl)
                .then(function (oResponse) { return oResponse.json(); })
                .then(function (oData) {
                    var aStatus = oData.data;
                    var iTotal = aStatus.reduce(function (iSum, oItem) {
                        return iSum + Number(oItem.value);
                    }, 0);

                    // Only these two nodes are touched; other model data stays intact
                    oAppModel.setProperty("/stockLot", aStatus);
                    oAppModel.setProperty("/stockLotTotal", iTotal);
                })
                .catch(function (oError) {
                    console.error("Failed to load order status data", oError);
                });
        },

        _initPaymentStatusChart: function () {
            var oVizFrame = this.byId("idPaymentStatusVizFrame");

            oVizFrame.setVizProperties({
                general: {
                    layout: {
                        padding: 0          // default is larger, so the ring gets more room
                    }
                },
                interaction: { selectability: { mode: "none" } },
                plotArea: {
                    drawingEffect: "normal",
                    dataLabel: {
                        visible: true,
                        type: "percentage",
                        formatString: "0%"
                    },
                    dataPointStyle: {
                        rules: [
                            { dataContext: { Status: "Processed" }, properties: { color: "#BBD9FF" }, displayName: "Processed" },
                            { dataContext: { Status: "In Process" }, properties: { color: "#5FBF8A" }, displayName: "In Process" },
                            { dataContext: { Status: "Failed / Rejected" }, properties: { color: "#D6BE85" }, displayName: "Failed / Rejected" }
                        ]
                    }
                },
                title: { visible: false },
                legend: { visible: false }
            });

            this._loadPaymentStatusData();
        },

        _loadPaymentStatusData: function () {
            var oAppModel = this.getOwnerComponent().getModel("mAppViewModel");
            var sUrl = sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/paymentStatus.json");

            fetch(sUrl)
                .then(function (oResponse) { return oResponse.json(); })
                .then(function (oData) {
                    var aStatus = oData.data;
                    var iTotal = aStatus.reduce(function (iSum, oItem) {
                        return iSum + Number(oItem.value);
                    }, 0);

                    // Only these two nodes are touched; other model data stays intact
                    oAppModel.setProperty("/paymentStatus", aStatus);
                    oAppModel.setProperty("/paymentStatusTotal", iTotal);
                })
                .catch(function (oError) {
                    console.error("Failed to load order status data", oError);
                });
        },

        _initOpenItemsChart: function () {
            var oVizFrame = this.byId("idOpenItemVizFrame");

            oVizFrame.setVizProperties({
                general: {
                    layout: {
                        padding: 0          // default is larger, so the ring gets more room
                    }
                },
                interaction: { selectability: { mode: "none" } },
                plotArea: {
                    drawingEffect: "normal",
                    dataLabel: {
                        visible: true,
                        type: "percentage",
                        formatString: "0%"
                    },
                    dataPointStyle: {
                        rules: [
                            { dataContext: { Status: "Invoices" }, properties: { color: "#BBD9FF" }, displayName: "Invoices" },
                            { dataContext: { Status: "Advances" }, properties: { color: "#5FBF8A" }, displayName: "Advances" },
                            { dataContext: { Status: "Debit Notes" }, properties: { color: "#D6BE85" }, displayName: "Debit Notes" },
                            { dataContext: { Status: "Credit Notes" }, properties: { color: "#A99BDD" }, displayName: "Credit Notes" },
                            { dataContext: { Status: "Security Deposits" }, properties: { color: "#3cc8f2" }, displayName: "Security Deposits" },
                        ]
                    }
                },
                title: { visible: false },
                legend: { visible: false }
            });

            this._loadOpenItemsData();
        },

        _loadOpenItemsData: function () {
            var oAppModel = this.getOwnerComponent().getModel("mAppViewModel");
            var sUrl = sap.ui.require.toUrl("com/itc/dealerportal/model/mockData/openItems.json");

            fetch(sUrl)
                .then(function (oResponse) { return oResponse.json(); })
                .then(function (oData) {
                    var aStatus = oData.data;
                    var iTotal = aStatus.reduce(function (iSum, oItem) {
                        return iSum + Number(oItem.value);
                    }, 0);

                    iTotal = formatter.formatIndianShort(iTotal);

                    // Only these two nodes are touched; other model data stays intact
                    oAppModel.setProperty("/openItems", aStatus);
                    oAppModel.setProperty("/openItemsTotal", iTotal);
                })
                .catch(function (oError) {
                    console.error("Failed to load order status data", oError);
                });
        },

        _setCurrentDate: function () {
            var mAppViewModel = this.getOwnerComponent().getModel("mAppViewModel");
            var oCurrentDate = formatter.getCurrentDate();
            mAppViewModel.setProperty("/currentDate", oCurrentDate);
        }



    });
});