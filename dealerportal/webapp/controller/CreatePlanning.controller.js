sap.ui.define([
    "com/itc/dealerportal/controller/BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/BusyIndicator",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (BaseController, JSONModel, BusyIndicator, MessageBox, MessageToast) {
    "use strict";

    const ROUTE = "RouteCreatePlanning";
    const EDIT_ROUTE = "RouteUpdatePlanning";
    const LIST_ROUTE = "RoutePlanning";
    const MODEL = "planningOdataModel";
    // All are mandatory. Keys match the request body
    const FIELDS = [
        "PaperMachine", "RunningQuality", "RunUpToDate", "ChangeoverQuality",
        "RunDateFrom", "RunDateTo", "FollowedByQuality", "Location",
        "ImageContent", "ImageFileName", "ImageMimeType"
    ];
    const IMAGE_FIELDS = ["ImageContent", "ImageFileName", "ImageMimeType"];
    const TEXT_FIELDS = FIELDS.filter((sField) => !IMAGE_FIELDS.includes(sField));
    const DATE_FIELDS = ["RunUpToDate", "RunDateFrom", "RunDateTo"];

    return BaseController.extend("com.itc.dealerportal.controller.CreatePlanning", {

        onInit: function () {
            this.getView().setModel(new JSONModel(), "create");
            this.getRouter().getRoute(ROUTE).attachPatternMatched(this._onRouteMatched, this);
            this.getRouter().getRoute(EDIT_ROUTE).attachPatternMatched(this._onRouteMatched, this);
        },

        _onRouteMatched: function (oEvent) {
            // "id" exists only on the edit route
            this._sId = oEvent.getParameter("arguments").id;
            this._oOriginal = {};
            this.onReset();
            if (this._sId) {
                this._loadRecord(this._sId);
            }
        },

        // Create: empty form. Edit: back to the saved values
        onReset: function () {
            const oData = {};
            FIELDS.forEach((sField) => { oData[sField] = this._oOriginal[sField] || ""; });
            this.getView().getModel("create").setData({ data: oData, errors: {}, preview: "", isEdit: !!this._sId });
            this.byId("imageUploader").clear();
        },

        _loadRecord: async function (sId) {
            BusyIndicator.show(0);
            try {
                const oModel = this.getModel(MODEL);
                await oModel.metadataLoaded(true);
                const oRecord = await this._request("read", oModel.createKey("/Planning", { ID: sId }));
                if (sId !== this._sId) {
                    return;
                }

                TEXT_FIELDS.forEach((sField) => {
                    const vValue = oRecord[sField];
                    // v2 returns dates as Date objects, the form and the action need yyyy-MM-dd
                    this._oOriginal[sField] = vValue instanceof Date ? vValue.toISOString().slice(0, 10) : (vValue || "");
                });
                this.onReset();
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, "planningLoadError"));
                this.getRouter().navTo(LIST_ROUTE);
            } finally {
                BusyIndicator.hide();
            }
        },

        onImageChange: function (oEvent) {
            const oFile = oEvent.getParameter("files")?.[0];
            this._clearImage();
            if (!oFile) {
                return;
            }

            const oModel = this.getView().getModel("create");
            const oReader = new FileReader();
            oReader.onload = () => {
                const sDataUrl = oReader.result;
                oModel.setProperty("/preview", sDataUrl);
                // Backend expects base64 without the "data:...;base64," prefix
                oModel.setProperty("/data/ImageContent", sDataUrl.split(",")[1]);
                oModel.setProperty("/data/ImageFileName", oFile.name);
                oModel.setProperty("/data/ImageMimeType", oFile.type);
                oModel.setProperty("/errors/ImageContent", "");
            };
            oReader.onerror = () => MessageBox.error(this.getText("imageReadError"));
            oReader.readAsDataURL(oFile);
        },

        onImageTypeError: function () {
            this._rejectImage("imageTypeError");
        },

        onImageSizeError: function () {
            this._rejectImage("imageSizeError");
        },

        _rejectImage: function (sKey) {
            this._clearImage();
            this.byId("imageUploader").clear();
            this.getView().getModel("create").setProperty("/errors/ImageContent", this.getText(sKey));
        },

        _clearImage: function () {
            const oModel = this.getView().getModel("create");
            ["ImageContent", "ImageFileName", "ImageMimeType"].forEach((sField) => {
                oModel.setProperty("/data/" + sField, "");
            });
            oModel.setProperty("/preview", "");
        },

        _validate: function () {
            const oModel = this.getView().getModel("create");
            const oData = oModel.getProperty("/data");
            const oErrors = {};

            FIELDS.forEach((sField) => {
                const bRequired = !this._sId || !!this._oOriginal[sField];
                if (!String(oData[sField] || "").trim()) {
                    if (bRequired) {
                        oErrors[sField] = this.getText("fieldRequired");
                    }
                } else if (DATE_FIELDS.includes(sField) && !/^\d{4}-\d{2}-\d{2}$/.test(oData[sField])) {
                    oErrors[sField] = this.getText("invalidDate");
                }
            });

            // ISO dates compare correctly as strings
            if (!oErrors.RunDateFrom && !oErrors.RunDateTo
                && oData.RunDateFrom && oData.RunDateTo && oData.RunDateTo < oData.RunDateFrom) {
                oErrors.RunDateTo = this.getText("dateRangeError");
            }

            oModel.setProperty("/errors", oErrors);
            return Object.keys(oErrors).length === 0;
        },

        onSubmit: async function () {
            if (!this._validate()) {
                MessageToast.show(this.getText("fixErrors"));
                return;
            }

            const bEdit = !!this._sId;
            const oData = this.getView().getModel("create").getProperty("/data");
            const oPayload = bEdit ? this._getChanges(oData) : oData;
            if (bEdit && Object.keys(oPayload).length === 1) {
                MessageToast.show(this.getText("noChanges"));
                return;
            }

            BusyIndicator.show(0);
            try {
                await this._request("create", bEdit ? "/updatePlanning" : "/createPlanning", oPayload);
                MessageToast.show(this.getText(bEdit ? "planningUpdated" : "planningCreated"));
                this.getRouter().navTo(LIST_ROUTE);
            } catch (oError) {
                MessageBox.error(this._getErrorMessage(oError, bEdit ? "planningUpdateError" : "planningCreateError"));
            } finally {
                BusyIndicator.hide();
            }
        },

        // ID plus only what the user changed. Image fields go only if a new image was chosen
        _getChanges: function (oData) {
            const oChanges = { ID: this._sId };
            TEXT_FIELDS.forEach((sField) => {
                if (oData[sField] !== this._oOriginal[sField]) {
                    oChanges[sField] = oData[sField];
                }
            });
            if (oData.ImageContent) {
                IMAGE_FIELDS.forEach((sField) => { oChanges[sField] = oData[sField]; });
            }
            return oChanges;
        },

        _request: function (sMethod, sPath, oData) {
            const oModel = this.getModel(MODEL);
            const mParameters = {
                headers: { "x-erp": this.getModel("authorizationModel").getProperty("/selectedErp") }
            };

            return new Promise((resolve, reject) => {
                mParameters.success = resolve;
                mParameters.error = reject;
                if (sMethod === "read") {
                    oModel.read(sPath, mParameters);
                } else {
                    oModel.create(sPath, oData, mParameters);
                }
            });
        },

        _getErrorMessage: function (oError, sFallbackKey) {
            try {
                return JSON.parse(oError.responseText).error.message.value;
            } catch (e) {
                const bForbidden = String(oError.statusCode) === "403";
                return this.getText(bForbidden ? "planningForbidden" : sFallbackKey);
            }
        },

        onCancel: function () {
            this.getRouter().navTo(LIST_ROUTE);
        }
    });
});