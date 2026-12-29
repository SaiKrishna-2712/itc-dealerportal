sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/format/DateFormat",
    "sap/ui/table/Column",
    "sap/m/Label",
    "sap/m/Text",
    "sap/m/Button",
    "sap/m/Link",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (BaseController, JSONModel, DateFormat,
    Column, Label, Text, Button, Link, MessageBox, MessageToast) {
    "use strict";

    // The only service names the page needs
    const MODEL = "planningOdataModel";
    const ENTITY_SET = "Planning";
    const ROUTE = "RoutePlanning";

    return BaseController.extend("com.itc.dealerportal.controller.Planning", {

        onInit: function () {
            this._properties = [];
            this._model = new JSONModel({ rows: [], count: 0, details: [] });
            this._model.setSizeLimit(Number.MAX_SAFE_INTEGER);
            this.getView().setModel(this._model, "view");
            this.getRouter().getRoute(ROUTE).attachPatternMatched(this._loadData, this);
        },

        _loadData: async function () {
            const oTable = this.byId("table");
            oTable.setBusy(true);

            try {
                await this._createColumns();
                const oData = await this._read("/" + ENTITY_SET);
                this._model.setProperty("/rows", oData.results.map((oResult) => this._toRow(oResult)));
                this._model.setProperty("/count", oData.results.length);
            } catch (oError) {
                MessageBox.error(this.getText("planningLoadError"));
            } finally {
                oTable.setBusy(false);
            }
        },

        // useBatch is true on the model, so read() is sent as an OData $batch
        _read: function (sPath) {
            const sErp = this.getModel("authorizationModel").getProperty("/selectedErp");

            return new Promise((resolve, reject) => {
                this.getModel(MODEL).read(sPath, {
                    headers: { "x-erp": sErp },
                    success: resolve,
                    error: reject
                });
            });
        },

        _createColumns: async function () {
            const oModel = this.getModel(MODEL);
            await oModel.metadataLoaded(true);
            await oModel.getMetaModel().loaded();

            const oTable = this.byId("table");
            if (oTable.getColumns().length) {
                return;
            }

            const oMetaModel = oModel.getMetaModel();
            const oEntitySet = oMetaModel.getODataEntitySet(ENTITY_SET);
            const oEntityType = oMetaModel.getODataEntityType(oEntitySet.entityType);
            const aKeys = oEntityType.key.propertyRef.map((oKey) => oKey.name);
            const isKey = (oProperty) => aKeys.includes(oProperty.name);

            // Key first, so the ID link is the first column
            this._properties = [...oEntityType.property].sort((a, b) => isKey(b) - isKey(a));

            this._properties.forEach((oProperty) => {
                const sText = "{view>" + oProperty.name + "}";

                oTable.addColumn(new Column({
                    // Fixed widths, so the table scrolls horizontally (ID is wider to fit the GUID)
                    width: isKey(oProperty) ? "21rem" : "12.5rem",
                    label: new Label({ text: this._getLabel(oProperty) }),
                    template: isKey(oProperty)
                        ? new Link({ text: sText, press: this.onShowDetails.bind(this) })
                        : new Text({ text: sText, wrapping: false })
                }));
            });

            oTable.addColumn(new Column({
                width: "6rem",
                hAlign: "Center",
                label: new Label({ text: this.getText("action") }),
                template: new Button({
                    icon: "sap-icon://edit",
                    type: "Transparent",
                    tooltip: this.getText("edit"),
                    press: this.onEdit.bind(this)
                })
            }));


        },

        // Backend label if there is one, otherwise "RunDateFrom" -> "Run Date From"
        _getLabel: function (oProperty) {
            return oProperty["sap:label"] || oProperty.name
                .replace(/([a-z])([A-Z])/g, "$1 $2")
                .replace(/^./, (sChar) => sChar.toUpperCase());
        },

        // Formats dates by their metadata type
        _toRow: function (oResult) {
            const oFormats = {
                "Edm.DateTime": DateFormat.getDateInstance({ style: "medium", UTC: true }),
                "Edm.DateTimeOffset": DateFormat.getDateTimeInstance({ style: "medium" })
            };
            const oRow = { ...oResult };

            this._properties.forEach(({ name, type }) => {
                if (oRow[name] && oFormats[type]) {
                    oRow[name] = oFormats[type].format(oRow[name]);
                }
            });
            return oRow;
        },

        // Reads the clicked record, Planning(guid'...'), and shows it in a dialog
        onShowDetails: async function (oEvent) {
            // Both the ID link and the Action button are inside the row
            const oRecord = oEvent.getSource().getBindingContext("view").getObject();
            const sPath = this.getModel(MODEL).createKey("/" + ENTITY_SET, oRecord);
            const oTable = this.byId("table");
            oTable.setBusy(true);

            try {
                const oRow = this._toRow(await this._read(sPath));
                this._model.setProperty("/details", this._properties.map((oProperty) => ({
                    label: this._getLabel(oProperty),
                    value: String(oRow[oProperty.name] ?? "")
                })));

                this._pDialog = this._pDialog || this.loadFragment({
                    name: "com.itc.dealerportal.view.fragments.PlanningDetails"
                });
                (await this._pDialog).open();
            } catch (oError) {
                MessageBox.error(this.getText("planningLoadError"));
            } finally {
                oTable.setBusy(false);
            }
        },

        onEdit: function (oEvent) {
            const oRecord = oEvent.getSource().getBindingContext("view").getObject();
            this.getRouter().navTo("RouteUpdatePlanning", { id: oRecord.ID });
        },

        onCloseDetails: function () {
            this.byId("planningDetailsDialog").close();
        },

        onCreate: function () {
            this.getRouter().navTo("RouteCreatePlanning");
        }
    });
});