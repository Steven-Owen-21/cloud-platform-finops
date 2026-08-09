"""Generate architecture diagram for Cloud Platform FinOps."""

import os
from diagrams import Diagram, Cluster, Edge
from diagrams.aws.compute import Fargate, Lambda
from diagrams.aws.network import ALB, APIGateway
from diagrams.aws.database import Dynamodb
from diagrams.aws.storage import S3
from diagrams.aws.management import Cloudwatch
from diagrams.aws.integration import SNS
from diagrams.onprem.ci import GithubActions
from diagrams.onprem.iac import Terraform

# Output path relative to project root
script_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.dirname(script_dir)
output_dir = os.path.join(project_root, "docs", "architecture")
os.makedirs(output_dir, exist_ok=True)
output_path = os.path.join(output_dir, "architecture")

with Diagram(
    "Cloud Platform FinOps",
    filename=output_path,
    show=False,
    direction="TB",
    graph_attr={"dpi": "150", "bgcolor": "white"},
):
    with Cluster("CI/CD"):
        github = GithubActions("GitHub Actions\nOIDC Federation")
        terraform = Terraform("Terraform\n8 Modules")

    with Cluster("AWS Workload Account"):
        with Cluster("Networking"):
            alb = ALB("Application\nLoad Balancer")

        with Cluster("Compute"):
            ecs = Fargate("ECS Fargate\nFinOps API")

        with Cluster("Cost Governance Lambdas"):
            remediation = Lambda("Remediation\nBusiness Hours")
            scanner = Lambda("Orphaned\nResource Scanner")
            reporter = Lambda("Cost Report\nGenerator")

        with Cluster("Data Layer"):
            dynamodb = Dynamodb("DynamoDB\nState Store")
            s3 = S3("S3\nArtifacts")

        with Cluster("Observability"):
            cloudwatch = Cloudwatch("CloudWatch\n+ X-Ray")

        with Cluster("Notifications"):
            sns = SNS("SNS\nAlerts")

    # CI/CD flow
    github >> Edge(label="deploy") >> ecs
    github >> Edge(label="terraform apply") >> terraform

    # Request flow
    alb >> ecs
    ecs >> dynamodb
    ecs >> s3

    # Lambda governance
    remediation >> Edge(label="Scale ECS") >> ecs
    scanner >> Edge(label="Scan") >> alb
    reporter >> Edge(label="Cost Data") >> s3

    # Monitoring
    cloudwatch >> Edge(color="orange", label="Alarms") >> sns
    ecs >> cloudwatch
    remediation >> cloudwatch
    scanner >> cloudwatch
    reporter >> cloudwatch
