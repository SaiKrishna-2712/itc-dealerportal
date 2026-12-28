sap.ui.define([
    "sap/m/ResponsivePopover",
    "sap/m/Button",
    "sap/m/Toolbar",
    "sap/m/SearchField",
    "sap/m/List",
    "sap/m/StandardListItem",
    "sap/m/Token",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/Device"
], (ResponsivePopover, Button, Toolbar, SearchField, List, StandardListItem, Token, Filter, FilterOperator, Device) => {
    "use strict";

    const createToken = (oCust, sPath) => {
        const oToken = new Token({
            key: oCust.Customer_ID,
            text: oCust.Customer_Name + " (" + oCust.Customer_ID.trim() + ")"
        });
        oToken.data("path", sPath);
        oToken.data("name", oCust.Customer_Name);
        oToken.data("email", oCust.Email || oCust.Customer_Email || oCust.customerEmail || oCust.Customer_email || "");
        return oToken;
    };

    return {

        // Customer ID of the first chosen token, or "" when nothing is chosen
        getKey(oInput) {
            const oToken = oInput && oInput.getTokens()[0];
            return oToken ? oToken.getKey().trim() : "";
        },

        // All chosen customers as [{ customerId, customerName, email }]
        getCustomers(oInput) {
            return oInput.getTokens().map((oToken) => ({
                customerId: oToken.getKey().trim(),
                customerName: oToken.data("name"),
                customerEmail: oToken.data("email")
            }));
        },

        // Dropdown under the field: 15 customers per scroll, server search.
        // mOptions.multiSelect: true for several customers (default: single)
        // mOptions.onChange: called after every selection change
        open(oView, oInput, mOptions = {}) {
            const bMulti = !!mOptions.multiSelect;
            const oComponent = oView.getController().getOwnerComponent();
            const oModel = oComponent.getModel("customerOdataModel");
            let iSearchTimer;
            let oPopover;

            const oList = new List({
                mode: bMulti ? "MultiSelect" : "SingleSelectMaster",
                includeItemInSelection: true,
                rememberSelections: true,
                growing: true,
                growingThreshold: 15,
                growingScrollToLoad: true,
                noDataText: "No dealers found",
                selectionChange: () => {
                    // true = include selections hidden by the current search
                    const aPaths = oList.getSelectedContextPaths(bMulti);
                    oInput.setTokens(aPaths.map((sPath) => createToken(oModel.getProperty(sPath), sPath)));
                    if (mOptions.onChange) {
                        mOptions.onChange();
                    }
                    if (!bMulti) {
                        oPopover.close();
                    }
                }
            });
            oList.setModel(oModel);
            oList.setSelectedContextPaths(oInput.getTokens().map((oToken) => oToken.data("path")));
            oList.bindItems({
                path: "/Customers",
                template: new StandardListItem({
                    title: "{Customer_Name}",
                    description: "{Customer_ID}"
                })
            });

            const fnSearch = (sValue) => {
                const sQuery = sValue.trim();
                clearTimeout(iSearchTimer);
                oList.getBinding("items").filter(sQuery
                    ? [new Filter("Customer_Name", FilterOperator.EQ, sQuery.toUpperCase())]
                    : [], "Application");
            };

            const oSearch = new SearchField({
                width: "100%",
                placeholder: "Search",
                liveChange: (oEvent) => {
                    const sValue = oEvent.getParameter("newValue");
                    clearTimeout(iSearchTimer);
                    iSearchTimer = setTimeout(() => fnSearch(sValue), 500);
                },
                search: (oEvent) => fnSearch(oEvent.getSource().getValue())
            });

            oPopover = new ResponsivePopover({
                showHeader: false,
                placement: "VerticalPreferredBottom",
                contentWidth: Math.max(oInput.getDomRef().offsetWidth, 320) + "px",
                contentHeight: "22rem",
                verticalScrolling: true,
                subHeader: new Toolbar({ content: [oSearch] }),
                content: [oList],
                afterClose: () => {
                    clearTimeout(iSearchTimer);
                    oPopover.destroy();
                }
            });
            // phones open full screen, so they need a button to close
            if (Device.system.phone) {
                oPopover.setEndButton(new Button({
                    text: "Close",
                    press: () => oPopover.close()
                }));
            }
            oView.addDependent(oPopover);
            oPopover.openBy(oInput);
        }
    };
});