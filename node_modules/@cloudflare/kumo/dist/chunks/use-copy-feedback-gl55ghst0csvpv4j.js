"use client";
import { useCallback, useEffect, useRef, useState } from "react";
//#region src/utils/use-copy-feedback.ts
/**
* Runs a copy operation and keeps its success feedback visible from the most
* recent successful attempt. Older asynchronous attempts cannot overwrite it.
*/
function useCopyFeedback(duration = 2e3) {
	const [copied, setCopied] = useState(false);
	const resetTimeoutRef = useRef(null);
	const attemptRef = useRef(0);
	useEffect(() => {
		return () => {
			attemptRef.current += 1;
			if (resetTimeoutRef.current !== null) clearTimeout(resetTimeoutRef.current);
		};
	}, []);
	return {
		copied,
		runCopy: useCallback(async (operation, onError) => {
			const attempt = ++attemptRef.current;
			if (resetTimeoutRef.current !== null) {
				clearTimeout(resetTimeoutRef.current);
				resetTimeoutRef.current = null;
			}
			try {
				const isCurrent = () => attemptRef.current === attempt;
				await operation(isCurrent);
				if (attemptRef.current !== attempt) return false;
				setCopied(true);
				resetTimeoutRef.current = setTimeout(() => {
					if (attemptRef.current !== attempt) return;
					setCopied(false);
					resetTimeoutRef.current = null;
				}, duration);
				return true;
			} catch (error) {
				if (attemptRef.current !== attempt) return false;
				setCopied(false);
				onError?.(error);
				return false;
			}
		}, [duration]),
		reset: useCallback(() => {
			attemptRef.current += 1;
			if (resetTimeoutRef.current !== null) {
				clearTimeout(resetTimeoutRef.current);
				resetTimeoutRef.current = null;
			}
			setCopied(false);
		}, [])
	};
}
//#endregion
export { useCopyFeedback as t };
