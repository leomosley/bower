declare const server: {
  fetch(request: Request): Response | Promise<Response>;
};

export default server;
