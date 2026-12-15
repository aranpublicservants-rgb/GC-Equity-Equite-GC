# Indigenous section menu: keep the current section marked after a jump

The English and French contents menus could mark Workplace Experience as current even after focus and the URL had moved to Representation. The scroll tracker was using only the header height, while the browser also applied each section’s scroll margin. The tracker now counts both offsets and keeps its existing minimum threshold.

The correction changes only the navigation indicator. The original links, focus, layout, evidence, downloads and datasets stay unchanged. In the local browser, the earlier behaviour was reproduced on the unchanged main page. The corrected pages retained the right section after activation and Back, including on narrow screens and with a slower browser. The targeted browser test now asserts the current section after ordinary scroll tracking takes over in both languages.
