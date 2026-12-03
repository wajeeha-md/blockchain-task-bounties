// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title TaskBounties
/// @notice Post tasks with ETH rewards, submit work, approve payouts, or refund after deadline.
contract TaskBounties {
    enum TaskStatus {
        Open,
        Paid,
        Cancelled
    }

    struct Task {
        address poster;
        string title;
        string description;
        uint256 rewardWei;
        uint64 deadline;
        TaskStatus status;
        address winner;
    }

    struct Submission {
        uint256 taskId;
        address hunter;
        string workUrl;
        bool approved;
    }

    uint256 public nextTaskId;
    uint256 public nextSubmissionId;

    mapping(uint256 => Task) public tasks;
    mapping(uint256 => Submission) public submissions;
    mapping(uint256 => mapping(address => bool)) public hasSubmitted;

    event TaskPosted(
        uint256 indexed taskId,
        address indexed poster,
        string title,
        string description,
        uint256 rewardWei,
        uint64 deadline
    );
    event WorkSubmitted(
        uint256 indexed taskId,
        uint256 indexed submissionId,
        address indexed hunter,
        string workUrl
    );
    event BountyApproved(
        uint256 indexed taskId,
        uint256 indexed submissionId,
        address indexed winner,
        uint256 rewardWei
    );
    event TaskCancelled(
        uint256 indexed taskId,
        address indexed poster,
        uint256 refundWei
    );

    error ZeroReward();
    error InvalidTitle();
    error InvalidDescription();
    error InvalidDeadline();
    error TaskNotFound();
    error TaskNotOpen();
    error DeadlinePassed();
    error DeadlineNotReached();
    error PosterCannotSubmit();
    error AlreadySubmitted();
    error InvalidWorkUrl();
    error NotTaskPoster();
    error SubmissionNotFound();
    error TransferFailed();

    /// @notice Post a new task funded with msg.value as the ETH bounty.
    function postTask(
        string calldata title,
        string calldata description,
        uint64 deadline
    ) external payable returns (uint256 taskId) {
        if (msg.value == 0) revert ZeroReward();
        uint256 titleLen = bytes(title).length;
        if (titleLen == 0 || titleLen > 120) revert InvalidTitle();
        uint256 descLen = bytes(description).length;
        if (descLen == 0 || descLen > 1000) revert InvalidDescription();
        if (deadline <= block.timestamp) revert InvalidDeadline();

        taskId = ++nextTaskId;
        tasks[taskId] = Task({
            poster: msg.sender,
            title: title,
            description: description,
            rewardWei: msg.value,
            deadline: deadline,
            status: TaskStatus.Open,
            winner: address(0)
        });

        emit TaskPosted(taskId, msg.sender, title, description, msg.value, deadline);
    }

    /// @notice Submit a link or proof of work for an open task before its deadline.
    function submitWork(uint256 taskId, string calldata workUrl) external returns (uint256 submissionId) {
        Task storage task = tasks[taskId];
        if (task.poster == address(0)) revert TaskNotFound();
        if (task.status != TaskStatus.Open) revert TaskNotOpen();
        if (block.timestamp > task.deadline) revert DeadlinePassed();
        if (msg.sender == task.poster) revert PosterCannotSubmit();
        if (hasSubmitted[taskId][msg.sender]) revert AlreadySubmitted();

        uint256 urlLen = bytes(workUrl).length;
        if (urlLen == 0 || urlLen > 300) revert InvalidWorkUrl();

        hasSubmitted[taskId][msg.sender] = true;
        submissionId = ++nextSubmissionId;
        submissions[submissionId] = Submission({
            taskId: taskId,
            hunter: msg.sender,
            workUrl: workUrl,
            approved: false
        });

        emit WorkSubmitted(taskId, submissionId, msg.sender, workUrl);
    }

    /// @notice Poster approves a submission and pays out the ETH bounty.
    function approveSubmission(uint256 taskId, uint256 submissionId) external {
        Task storage task = tasks[taskId];
        if (task.poster == address(0)) revert TaskNotFound();
        if (msg.sender != task.poster) revert NotTaskPoster();
        if (task.status != TaskStatus.Open) revert TaskNotOpen();

        Submission storage sub = submissions[submissionId];
        if (sub.hunter == address(0) || sub.taskId != taskId) revert SubmissionNotFound();

        // Effects before interaction (Checks-Effects-Interactions)
        task.status = TaskStatus.Paid;
        task.winner = sub.hunter;
        sub.approved = true;
        uint256 reward = task.rewardWei;

        emit BountyApproved(taskId, submissionId, sub.hunter, reward);

        (bool ok, ) = sub.hunter.call{value: reward}("");
        if (!ok) revert TransferFailed();
    }

    /// @notice Poster cancels an expired, unpaid task and reclaims the ETH bounty.
    function cancelAndRefund(uint256 taskId) external {
        Task storage task = tasks[taskId];
        if (task.poster == address(0)) revert TaskNotFound();
        if (msg.sender != task.poster) revert NotTaskPoster();
        if (task.status != TaskStatus.Open) revert TaskNotOpen();
        if (block.timestamp <= task.deadline) revert DeadlineNotReached();

        // Effects before interaction (Checks-Effects-Interactions)
        task.status = TaskStatus.Cancelled;
        uint256 refund = task.rewardWei;

        emit TaskCancelled(taskId, msg.sender, refund);

        (bool ok, ) = msg.sender.call{value: refund}("");
        if (!ok) revert TransferFailed();
    }
}

