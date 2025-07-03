import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { unknown, z } from "zod";
import * as parse5 from 'parse5';

// Define a simple news article class that contains title, summary, detail, and URL
class NewsArticle {
  constructor(
    public title: string,
    public summary: string,
    public detail: string,
    public url: string
  ) { }
}

// Define a mapping of article brands to their respective handlers
const articleBrands: Record<string, (document: any, url: string) => string> = {
  "thanhnien.vn": (document: any, url: string) => handleThanhNien(document, url),
  "tuoitre.vn": (document: any, url: string) => handleTuoiTre(document, url),
};

const handleDocument = (document: any, url: string): string => {
  let domain = getDomain(url);
  domain = domain.toLowerCase();

  const func = articleBrands[domain];

  if (func) {
    return func(document, url);
  } else {
    throw new Error(`No handler for domain: ${domain}`);
  }
}

const getDomain = (url: string): string => {
  try {
    const parsedUrl = new URL(url);
    return parsedUrl.hostname;
  } catch (error) {
    throw new Error(`Invalid URL: ${url}`);
  }
}

const handleThanhNien = (document: any, url: string): string => {
  // Extract title and summary from the HTML document
  // that lies within the class name "detail-title"
  const titleNode = findElements(document, 'h1', 'detail-title')[0];

  // extract summary from the HTML document
  // that lies within the class name "detail-sapo"
  const summaryNode = findElements(document, 'h2', 'detail-sapo')[0];

  // extract detail from the HTML document
  // that lies within the class name "detail-cmain"
  const detailNode = findElements(document, 'div', 'detail-content')[0];
  // in detailNode contains a tag <script> that we need to remove
  // so we can extract the text content
  if (detailNode && detailNode.childNodes) {
    detailNode.childNodes = detailNode.childNodes.filter((child: any) => child.tagName !== 'script');
  }

  if (!titleNode || !summaryNode || !detailNode) {
    throw new Error("Could not find required elements in the HTML document");
  }

  const title = parse5.serialize(titleNode).replace(/<[^>]*>/g, '').trim();
  const summary = parse5.serialize(summaryNode).replace(/<[^>]*>/g, '').trim();
  const detail = parse5.serialize(detailNode).replace(/<[^>]*>/g, '').trim();

  const article = new NewsArticle(title, summary, detail, url);

  // Return the summary of the article  
  // as a JSON object
  const content = JSON.stringify({
    title: article.title,
    summary: article.summary,
    detail: article.detail,
    url: article.url
  }, null, 2);

  return content;
}

const handleTuoiTre = (document: any, url: string): string => {
  // Extract title and summary from the HTML document
  // that lies within the class name "detail-title"
  const titleNode = findElements(document, 'h1', 'detail-title')[0];

  // extract summary from the HTML document
  // that lies within the class name "detail-sapo"
  const summaryNode = findElements(document, 'h2', 'detail-sapo')[0];

  // extract detail from the HTML document
  // that lies within the class name "detail-cmain"
  const detailNode = findElements(document, 'div', 'detail-content')[0];
  // in detailNode contains a tag <script> that we need to remove
  // so we can extract the text content
  if (detailNode && detailNode.childNodes) {
    detailNode.childNodes = detailNode.childNodes.filter((child: any) => child.tagName !== 'script');
  }

  // remove div with type equals `RelatedOneNews`
  if (detailNode && detailNode.childNodes) {
    detailNode.childNodes = detailNode.childNodes.filter((child: any) => {
      return !(child.tagName === 'div' && child.attrs?.some((attr: any) => attr.name === 'type' && attr.value === 'RelatedOneNews'));
    });
  }

  // remove div with class equals `readmore-body-box d-none`
  if (detailNode && detailNode.childNodes) {
    detailNode.childNodes = detailNode.childNodes.filter((child: any) => {
      return !(child.tagName === 'div' && child.attrs?.some((attr: any) => attr.name === 'class' && attr.value === 'readmore-body-box d-none'));
    });
  }

  if (!titleNode || !summaryNode || !detailNode) {
    throw new Error("Could not find required elements in the HTML document");
  }

  const title = parse5.serialize(titleNode).replace(/<[^>]*>/g, '').trim();
  const summary = parse5.serialize(summaryNode).replace(/<[^>]*>/g, '').trim();
  const detail = parse5.serialize(detailNode).replace(/<[^>]*>/g, '').trim();

  const article = new NewsArticle(title, summary, detail, url);

  // Return the summary of the article  
  // as a JSON object
  const content = JSON.stringify({
    title: article.title,
    summary: article.summary,
    detail: article.detail,
    url: article.url
  }, null, 2);

  return content;
}

const fetchPage = async (url: string): Promise<string> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch page: ${response.statusText}`);
  }
  return response.text();
}

// Recursively find all elements with class "item"
function findElements(node: any, tag: string, className: string): any[] {
  let results: any[] = [];

  if (node.childNodes) {
    for (const child of node.childNodes) {
      if (child.tagName === tag && child.attrs?.some(attr => attr.name === 'class' && attr.value.includes(className))) {
        results.push(child);
      }
      results = results.concat(findElements(child, tag, className));
    }
  }

  return results;
}

// Create an MCP server
const server = new McpServer({
  name: "summarize-news-server",
  version: "1.0.0"
});

// Register a tool to summarize news articles
server.registerTool("summarize-news",
  {
    title: "Summarize News Tool",
    description: "Fetch and summarize a news article",
    inputSchema: { url: z.string().url() }
  },
  async ({ url }) => {
    try {
      const html = await fetchPage(url);
      const document = parse5.parse(html);
      const content = handleDocument(document, url);

      return { content: [{ type: "text", text: String(content) }] };
    } catch (error) {
      return { content: [{ type: "text", text: String(`Error fetching article: ${error.message}`) }] };
    }
  }
);

// Add an addition tool
server.registerTool("add",
  {
    title: "Addition Tool",
    description: "Add two numbers",
    inputSchema: { a: z.number(), b: z.number() }
  },
  async ({ a, b }) => ({
    content: [{ type: "text", text: String(a + b) }]
  })
);


// Add a dynamic greeting resource
server.registerResource(
  "greeting",
  new ResourceTemplate("greeting://{name}", { list: undefined }),
  {
    title: "Greeting Resource",      // Display name for UI
    description: "Dynamic greeting generator"
  },
  async (uri, { name }) => ({
    contents: [{
      uri: uri.href,
      text: `Hello, ${name}!`
    }]
  })
);

// Start receiving messages on stdin and sending messages on stdout
const transport = new StdioServerTransport();
await server.connect(transport);
