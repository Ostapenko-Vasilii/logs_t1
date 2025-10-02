# Terraform Insights

This project is a Next.js application for parsing and visualizing Terraform logs.

## Core Features:

- **Log Parsing**: Parses Terraform log files in JSON format to extract key information.
- **Timestamp and Log Level Extraction**: Extracts timestamps and log levels, even when not explicitly stated, using heuristics and regular expressions.
- **Terraform Section Recognition**: Identifies and marks the beginning and end of 'terraform plan' and 'terraform apply' sections in the logs.
- **JSON Block Extraction**: Extracts JSON blocks from 'tf_http_req_body' and 'tf_http_res_body' fields with lazy loading for improved performance.
- **Log Visualization**: Presents logs with color-coded levels, request/response grouping by 'tf_req_id', and full-text search.
- **Multi-field Search**: Allows searching by multiple fields (e.g., 'tf_resource_type' and a time range) using a dedicated UI or tab.
- **Chronological Visualization**: Generates and displays a Gantt chart or flowchart visualizing the timeline of requests and responses based on 'tf_req_id' and dependencies.

## How to Run the Project

1.  **Install dependencies:**
    ```bash
    npm install
    ```
2.  **Run**
    ```bash
     npm install cross-env --save-dev    
    ```
3.  **Run in development mode:**
    ```bash
    npm run build
    ```
    
    The application will be available at `http://localhost:3000`.

## Docker

To build the Docker image, run:

```bash
npm run docker:build
```

To run the Docker container:

```bash
docker run -p 3000:3000 terraform-insights
```
