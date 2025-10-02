# **Terraform Insights**

## Core Features:

- **Log Parsing**: Parses Terraform log files in JSON format to extract key information.
- **Timestamp and Log Level Extraction**: Extracts timestamps and log levels, even when not explicitly stated, using heuristics and regular expressions. Empty fields are handled correctly and displayed in the UI.
- **Terraform Section Recognition**: Identifies and marks the beginning and end of 'terraform plan' and 'terraform apply' sections in the logs.
- **JSON Block Extraction**: Extracts JSON blocks from 'tf_http_req_body' and 'tf_http_res_body' fields with lazy loading for improved performance. Empty fields are handled correctly and displayed in the UI.
- **Log Visualization**: Presents logs with color-coded levels, request/response grouping by 'tf_req_id', and full-text search. Empty fields are handled correctly and displayed in the UI.
- **Multi-field Search**: Allows searching by multiple fields (e.g., 'tf_resource_type' and a time range) using a dedicated UI or tab. Empty fields are handled correctly and displayed in the UI.
- **Chronological Visualization**: Generates and displays a Gantt chart or flowchart visualizing the timeline of requests and responses based on 'tf_req_id' and dependencies. Empty fields are handled correctly and displayed in the UI.

## How to Run the Project

1.  **Install dependencies:**
    ```bash
    npm install
    ```
2.  **Run in development mode:**
    ```bash
    npm run dev
    ```
    The application will be available at `http://localhost:3000`.

## Style Guidelines:

- **Primary Color**: Dark Blue (#3F51B5), evoking stability, trust, and understanding of complex systems. This aligns with the analytical nature of log viewing.
- **Background Color**: Very Light Gray (#F0F2F5), providing a neutral background that allows log details and visualizations to stand out, ensuring readability.
- **Accent Color**: Soft Amber (#FFB300), used sparingly for interactive elements or highlights that draw attention to important anomalies or insights.
- **Primary Font**: 'Inter', a sans-serif font known for its on-screen readability, ensuring clear presentation of log entries.
- **Code Font**: 'Source Code Pro' for displaying JSON blocks and other code snippets.
- Use clear, functional icons to represent different log levels, tf_req_id groupings, and interactive elements like search and expand/collapse controls.
- Maintain a clean, well-organized layout with a clear visual hierarchy to facilitate quick scanning and understanding of log data. Utilize panels, tabs, and expandable sections to manage complexity.
