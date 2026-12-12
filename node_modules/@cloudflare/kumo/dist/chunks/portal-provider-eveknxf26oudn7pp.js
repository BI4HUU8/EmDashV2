"use client";
import { createContext, useContext } from "react";
import { jsx } from "react/jsx-runtime";
//#region src/utils/portal-provider.tsx
const PortalContainerContext = createContext(null);
/**
* KumoPortalProvider — sets the default portal container for all Kumo overlay components.
*
* Use this to render Kumo overlays (Dialog, Tooltip, DropdownMenu, Select, Combobox,
* Popover, CommandPalette, Toast) inside a Shadow DOM or custom container.
*
* When not provided, overlays portal to `document.body` (default browser behavior).
* Individual components can override this via their own `container` prop.
*
* For app-wide portal stacking, consumers should set `isolation: isolate` on
* their app root (not `<body>`). Do not add z-index workarounds to Kumo's
* portaled components or target Base UI internal data attributes.
*
* @example Shadow DOM usage
* ```tsx
* function WebComponent() {
*   const shadowRef = useRef<ShadowRoot>(null);
*
*   useEffect(() => {
*     shadowRef.current = hostElement.attachShadow({ mode: 'open' });
*   }, []);
*
*   return (
*     <KumoPortalProvider container={shadowRef.current}>
*       <App />
*     </KumoPortalProvider>
*   );
* }
* ```
*
* @example Custom container
* ```tsx
* const containerRef = useRef<HTMLDivElement>(null);
*
* <div ref={containerRef}>
*   <KumoPortalProvider container={containerRef}>
*     <Dialog.Root>...</Dialog.Root>
*   </KumoPortalProvider>
* </div>
* ```
*/
function KumoPortalProvider({ container, children }) {
	return /* @__PURE__ */ jsx(PortalContainerContext.Provider, {
		value: container,
		children
	});
}
/**
* Hook to get the portal container from context.
* Returns null if no provider is present (defaults to document.body).
*
* @internal Used by overlay components to resolve their portal container.
*/
function usePortalContainer() {
	return useContext(PortalContainerContext);
}
//#endregion
export { usePortalContainer as n, KumoPortalProvider as t };
