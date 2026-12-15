# Both apps behind one address, laid out like GitHub Pages: HSK at /, the other languages at /languages/
FROM nginx:alpine
COPY --chmod=755 HSK_Sprint/site/ /usr/share/nginx/html/
COPY --chmod=755 Language_Practice/site/ /usr/share/nginx/html/languages/
EXPOSE 80
