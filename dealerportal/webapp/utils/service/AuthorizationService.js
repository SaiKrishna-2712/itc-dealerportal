sap.ui.define([], () => {
    "use strict";

    var oAuthorization = {
        userId: null,
        roles: [],
        scopes: []
    };

    /**
     * Converts:
     *
     * com-itc-dealerportal-auth-service!t51195.Order.Create
     *
     * into:
     *
     * Order.Create
     */
    function normalizeScope(sScope) {

        var aParts = sScope.split(".");

        return aParts.length >= 2
            ? aParts.slice(-2).join(".")
            : sScope;
    }

    return {

        /**
         * Initialize authorization details
         * using the response from UserContext API.
         */
        initialize: function (oUserContext) {

            oAuthorization.userId =
                oUserContext.userId || null;

            oAuthorization.roles =
                oUserContext.roles || [];

            oAuthorization.scopes =
                (oUserContext.scopes || [])
                    .map(normalizeScope);

            console.log(
                "Authorization initialized:",
                oAuthorization
            );
        },

        /**
         * Check whether user has a particular scope.
         *
         * Example:
         * hasScope("Order.Create")
         */
        hasScope: function (sScope) {

            return oAuthorization.scopes.includes(sScope);
        },

        /**
         * Check whether user has a particular role.
         *
         * Example:
         * hasRole("ITC_Dealer_RC")
         */
        hasRole: function (sRole) {

            return oAuthorization.roles.includes(sRole);
        },

        /**
         * Check whether user has at least one
         * of the provided scopes.
         */
        hasAnyScope: function (aScopes) {

            return aScopes.some(function (sScope) {

                return this.hasScope(sScope);

            }.bind(this));
        },

        /**
         * Check whether user has all
         * of the provided scopes.
         */
        hasAllScopes: function (aScopes) {

            return aScopes.every(function (sScope) {

                return this.hasScope(sScope);

            }.bind(this));
        },

        /**
         * Get all normalized scopes.
         */
        getScopes: function () {

            return oAuthorization.scopes;
        },

        /**
         * Get all roles.
         */
        getRoles: function () {

            return oAuthorization.roles;
        },

        /**
         * Get current user ID.
         */
        getUserId: function () {

            return oAuthorization.userId;
        }
    };
});